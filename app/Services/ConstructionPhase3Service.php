<?php

namespace App\Services;

use App\Models\ConstructionDebt;
use App\Models\ConstructionEquipment;
use App\Models\ConstructionEquipmentRental;
use App\Models\ConstructionProjectWorker;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionSubcontract;
use App\Models\ConstructionSubcontractPayment;
use App\Models\ConstructionSubcontractProgress;
use App\Models\ConstructionSubcontractTerm;
use App\Models\ConstructionSupplier;
use App\Models\ConstructionTransaction;
use App\Models\ConstructionWagePayroll;
use App\Models\ConstructionWagePayrollItem;
use App\Models\ConstructionWorker;
use App\Models\ConstructionWorkerAttendance;
use App\Models\Project;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class ConstructionPhase3Service
{
    public function __construct(public ConstructionFinanceService $finance) {}

    /**
     * Create a new subcontractor / borongan SPK contract with optional initial termin schedule.
     *
     * @param  array<string, mixed>  $data
     */
    public function createSubcontract(Project $project, array $data, ?int $userId = null): ConstructionSubcontract
    {
        return DB::transaction(function () use ($project, $data, $userId): ConstructionSubcontract {
            $startDate = Carbon::parse((string) $data['start_date']);
            $supplier = ! empty($data['supplier_id'])
                ? ConstructionSupplier::query()->find((int) $data['supplier_id'])
                : null;
            $vendorName = trim((string) ($data['vendor_name'] ?? $supplier?->name ?? 'Subkontraktor'));
            if ($vendorName === '') {
                $vendorName = 'Subkontraktor';
            }

            $paymentType = ($data['payment_type'] ?? 'termin') === 'direct' ? 'direct' : 'termin';
            $scheduleDate = ! empty($data['payment_schedule_date'])
                ? Carbon::parse((string) $data['payment_schedule_date'])->format('Y-m-d')
                : null;
            $endDate = ! empty($data['end_date'])
                ? Carbon::parse((string) $data['end_date'])->format('Y-m-d')
                : null;

            $subcontract = ConstructionSubcontract::query()->create([
                'ref_no' => $this->finance->nextMonthlyRef('construction_subcontracts', 'SPK', $startDate),
                'project_id' => $project->id,
                'supplier_id' => $supplier?->id,
                'vendor_name' => $vendorName,
                'contract_type' => (string) ($data['contract_type'] ?? 'borongan'),
                'payment_type' => $paymentType,
                'scope_title' => trim((string) $data['scope_title']),
                'scope_notes' => ! empty($data['scope_notes']) ? trim((string) $data['scope_notes']) : null,
                'contract_value' => (int) ($data['contract_value'] ?? 0),
                'retention_percent' => $paymentType === 'direct' ? 0 : (float) ($data['retention_percent'] ?? 0),
                'progress_percent' => 0,
                'start_date' => $startDate->format('Y-m-d'),
                'end_date' => $endDate,
                'payment_schedule_date' => $scheduleDate,
                'status' => 'active',
                'created_by' => $userId,
            ]);

            $terms = $data['terms'] ?? [];
            if ($paymentType === 'direct' && empty($terms)) {
                ConstructionSubcontractTerm::query()->create([
                    'subcontract_id' => $subcontract->id,
                    'name' => 'Pelunasan Kontrak',
                    'percentage' => 100,
                    'amount' => (int) $subcontract->contract_value,
                    'required_progress_percent' => 0,
                    'target_date' => $scheduleDate ?? $endDate,
                    'notes' => 'Pembayaran lunas (Direct Payment)',
                    'sort_order' => 1,
                ]);
            } else {
                foreach ($terms as $idx => $term) {
                    $amount = (int) ($term['amount'] ?? 0);
                    if ($amount <= 0) {
                        continue;
                    }
                    ConstructionSubcontractTerm::query()->create([
                        'subcontract_id' => $subcontract->id,
                        'name' => trim((string) $term['name']),
                        'percentage' => (float) ($term['percentage'] ?? 0),
                        'amount' => $amount,
                        'required_progress_percent' => max(0, min(100, (int) ($term['required_progress_percent'] ?? 0))),
                        'target_date' => ! empty($term['target_date']) ? Carbon::parse((string) $term['target_date'])->format('Y-m-d') : null,
                        'notes' => ! empty($term['notes']) ? trim((string) $term['notes']) : null,
                        'sort_order' => $idx + 1,
                    ]);
                }
            }

            $this->syncSubcontractDebt($subcontract, $userId);

            return $subcontract->load(['terms', 'payments', 'progressLogs']);
        });
    }

    /**
     * Create or update the linked payable debt record for a subcontractor SPK.
     */
    public function syncSubcontractDebt(ConstructionSubcontract $subcontract, ?int $userId = null): void
    {
        $existing = ConstructionDebt::query()
            ->where('source_type', 'subcontract')
            ->where('source_id', $subcontract->id)
            ->first();

        $contractValue = (int) $subcontract->contract_value;
        if ($contractValue <= 0 || $subcontract->status === 'cancelled') {
            return;
        }

        $subcontractPaidSum = (int) $subcontract->payments()->sum('amount');
        $debtPaidSum = $existing ? (int) $existing->payments()->sum('amount') : 0;
        $syncedPaid = min($contractValue, max($subcontractPaidSum, $debtPaidSum));

        $startDate = $subcontract->start_date ?? Carbon::today();
        $dueDate = $subcontract->end_date ?? $subcontract->payment_schedule_date;
        $notes = "Subkon {$subcontract->vendor_name} - {$subcontract->scope_title}";

        if ($existing) {
            $existing->update([
                'supplier_id' => $subcontract->supplier_id,
                'counterparty_name' => $subcontract->vendor_name,
                'reference_number' => $subcontract->ref_no,
                'transaction_date' => $startDate->format('Y-m-d'),
                'due_date' => $dueDate?->format('Y-m-d'),
                'total_amount' => $contractValue,
                'paid_amount' => $syncedPaid,
                'notes' => $notes,
            ]);

            return;
        }

        ConstructionDebt::query()->create([
            'ref_no' => $this->finance->nextMonthlyRef('construction_debts', 'HUT', $startDate),
            'project_id' => $subcontract->project_id,
            'direction' => 'payable',
            'category' => 'subkon',
            'supplier_id' => $subcontract->supplier_id,
            'counterparty_name' => $subcontract->vendor_name,
            'reference_number' => $subcontract->ref_no,
            'transaction_date' => $startDate->format('Y-m-d'),
            'due_date' => $dueDate?->format('Y-m-d'),
            'total_amount' => $contractValue,
            'paid_amount' => $syncedPaid,
            'notes' => $notes,
            'source_type' => 'subcontract',
            'source_id' => $subcontract->id,
            'created_by' => $userId ?? $subcontract->created_by,
        ]);
    }

    /**
     * Update subcontract contract details.
     *
     * @param  array<string, mixed>  $data
     */
    public function updateSubcontract(ConstructionSubcontract $subcontract, array $data): ConstructionSubcontract
    {
        $supplier = ! empty($data['supplier_id'])
            ? ConstructionSupplier::query()->find((int) $data['supplier_id'])
            : null;
        $vendorName = trim((string) ($data['vendor_name'] ?? $supplier?->name ?? $subcontract->vendor_name));

        $paymentType = array_key_exists('payment_type', $data) && $data['payment_type'] !== null
            ? ($data['payment_type'] === 'direct' ? 'direct' : 'termin')
            : ($subcontract->payment_type ?: 'termin');

        $payload = [
            'supplier_id' => $supplier?->id ?? $subcontract->supplier_id,
            'vendor_name' => $vendorName !== '' ? $vendorName : $subcontract->vendor_name,
            'contract_type' => $data['contract_type'] ?? $subcontract->contract_type,
            'payment_type' => $paymentType,
            'scope_title' => isset($data['scope_title']) ? trim((string) $data['scope_title']) : $subcontract->scope_title,
            'scope_notes' => array_key_exists('scope_notes', $data) ? ($data['scope_notes'] ? trim((string) $data['scope_notes']) : null) : $subcontract->scope_notes,
            'contract_value' => (int) ($data['contract_value'] ?? $subcontract->contract_value),
            'retention_percent' => $paymentType === 'direct' ? 0 : (float) ($data['retention_percent'] ?? $subcontract->retention_percent),
            'start_date' => ! empty($data['start_date']) ? Carbon::parse((string) $data['start_date'])->format('Y-m-d') : $subcontract->start_date,
            'end_date' => array_key_exists('end_date', $data) ? ($data['end_date'] ? Carbon::parse((string) $data['end_date'])->format('Y-m-d') : null) : $subcontract->end_date,
            'payment_schedule_date' => array_key_exists('payment_schedule_date', $data)
                ? ($data['payment_schedule_date'] ? Carbon::parse((string) $data['payment_schedule_date'])->format('Y-m-d') : null)
                : $subcontract->payment_schedule_date,
            'status' => $data['status'] ?? $subcontract->status,
        ];

        if (array_key_exists('progress_percent', $data) && $data['progress_percent'] !== null && $data['progress_percent'] !== '') {
            $payload['progress_percent'] = max(0, min(100, (int) $data['progress_percent']));
        }

        $subcontract->update($payload);
        $this->syncSubcontractDebt($subcontract->fresh());

        return $subcontract;
    }

    /**
     * Sync subcontract billing terms (keeps terms that already have payments).
     *
     * @param  list<array<string, mixed>>  $terms
     */
    public function syncSubcontractTerms(ConstructionSubcontract $subcontract, array $terms): void
    {
        DB::transaction(function () use ($subcontract, $terms): void {
            $keptIds = [];

            foreach ($terms as $idx => $row) {
                $payload = [
                    'name' => trim((string) $row['name']),
                    'percentage' => (float) ($row['percentage'] ?? 0),
                    'amount' => (int) ($row['amount'] ?? 0),
                    'required_progress_percent' => max(0, min(100, (int) ($row['required_progress_percent'] ?? 0))),
                    'target_date' => ! empty($row['target_date']) ? Carbon::parse((string) $row['target_date'])->format('Y-m-d') : null,
                    'notes' => ! empty($row['notes']) ? trim((string) $row['notes']) : null,
                    'sort_order' => $idx + 1,
                ];

                if (! empty($row['id'])) {
                    $existing = ConstructionSubcontractTerm::query()
                        ->where('subcontract_id', $subcontract->id)
                        ->where('id', (int) $row['id'])
                        ->first();
                    if ($existing) {
                        $existing->update($payload);
                        $keptIds[] = $existing->id;

                        continue;
                    }
                }

                $created = ConstructionSubcontractTerm::query()->create([
                    'subcontract_id' => $subcontract->id,
                    ...$payload,
                ]);
                $keptIds[] = $created->id;
            }

            ConstructionSubcontractTerm::query()
                ->where('subcontract_id', $subcontract->id)
                ->whereNotIn('id', $keptIds)
                ->doesntHave('payments')
                ->delete();
        });
    }

    /**
     * Log physical progress for a subcontract and update the contract header.
     *
     * @param  array<string, mixed>  $data
     */
    public function recordSubcontractProgress(
        ConstructionSubcontract $subcontract,
        array $data,
        ?int $userId = null,
    ): ConstructionSubcontractProgress {
        return DB::transaction(function () use ($subcontract, $data, $userId): ConstructionSubcontractProgress {
            $pct = max(0, min(100, (int) $data['progress_percent']));
            $log = ConstructionSubcontractProgress::query()->create([
                'subcontract_id' => $subcontract->id,
                'progress_date' => Carbon::parse((string) $data['progress_date'])->format('Y-m-d'),
                'progress_percent' => $pct,
                'notes' => ! empty($data['notes']) ? trim((string) $data['notes']) : null,
                'created_by' => $userId,
            ]);

            $updates = ['progress_percent' => $pct];
            if ($pct === 100 && $subcontract->status === 'active') {
                $updates['status'] = 'completed';
            }
            $subcontract->update($updates);

            return $log;
        });
    }

    /**
     * Record a partial or full payment against a subcontract term -> auto-posts 'subkon' expense.
     *
     * @param  array<string, mixed>  $data
     */
    public function recordSubcontractPayment(
        ConstructionSubcontract $subcontract,
        array $data,
        ?int $userId = null,
    ): ConstructionSubcontractPayment {
        return DB::transaction(function () use ($subcontract, $data, $userId): ConstructionSubcontractPayment {
            $term = ConstructionSubcontractTerm::query()
                ->where('subcontract_id', $subcontract->id)
                ->findOrFail((int) $data['term_id']);

            $date = Carbon::parse((string) $data['payment_date']);
            $amount = max(1, (int) $data['amount']);
            $refNo = $this->finance->nextMonthlyRef('construction_subcontract_payments', 'SBP', $date);
            $proofUrls = array_values(array_filter(array_map(
                static fn ($u): string => trim((string) $u),
                is_array($data['proof_urls'] ?? null) ? $data['proof_urls'] : []
            )));
            $primaryProof = $proofUrls[0] ?? ($data['proof_url'] ?? null);
            if ($primaryProof && empty($proofUrls)) {
                $proofUrls = [$primaryProof];
            }

            $tx = $this->finance->recordTransaction([
                'ref_no' => $refNo,
                'account_id' => (int) $data['account_id'],
                'project_id' => $subcontract->project_id,
                'transaction_date' => $date->format('Y-m-d'),
                'type' => 'expense',
                'category' => 'subkon',
                'amount' => $amount,
                'description' => "Pembayaran Subkon ({$subcontract->ref_no}) — {$term->name} ({$subcontract->vendor_name})",
                'receipt_url' => $primaryProof,
                'source_type' => 'subcontract_payment',
            ], $userId);

            $payment = ConstructionSubcontractPayment::query()->create([
                'ref_no' => $refNo,
                'project_id' => $subcontract->project_id,
                'subcontract_id' => $subcontract->id,
                'term_id' => $term->id,
                'account_id' => (int) $data['account_id'],
                'payment_date' => $date->format('Y-m-d'),
                'amount' => $amount,
                'reference_number' => ! empty($data['reference_number']) ? trim((string) $data['reference_number']) : null,
                'notes' => ! empty($data['notes']) ? trim((string) $data['notes']) : null,
                'proof_url' => $primaryProof,
                'proof_urls' => ! empty($proofUrls) ? $proofUrls : null,
                'transaction_id' => $tx->id,
                'created_by' => $userId,
            ]);

            $tx->update(['source_id' => $payment->id]);

            $syncedPaid = min((int) $subcontract->contract_value, (int) $subcontract->payments()->sum('amount'));
            ConstructionDebt::query()
                ->where('source_type', 'subcontract')
                ->where('source_id', $subcontract->id)
                ->update(['paid_amount' => $syncedPaid]);

            return $payment->load(['term', 'account']);
        });
    }

    /**
     * Delete a subcontract payment and reverse its linked 'subkon' ledger transaction.
     */
    public function deleteSubcontractPayment(ConstructionSubcontractPayment $payment): void
    {
        DB::transaction(function () use ($payment): void {
            $subcontract = $payment->subcontract;
            if ($payment->transaction_id) {
                ConstructionTransaction::query()->where('id', $payment->transaction_id)->delete();
            }
            $payment->delete();

            if ($subcontract) {
                $syncedPaid = min((int) $subcontract->contract_value, (int) $subcontract->payments()->sum('amount'));
                ConstructionDebt::query()
                    ->where('source_type', 'subcontract')
                    ->where('source_id', $subcontract->id)
                    ->update(['paid_amount' => $syncedPaid]);
            }
        });
    }

    /**
     * Record an equipment rental contract (cash -> 'sewa_alat' expense, credit -> auto payable debt).
     *
     * @param  array<string, mixed>  $data
     */
    public function recordEquipmentRental(
        Project $project,
        array $data,
        ?int $userId = null,
    ): ConstructionEquipmentRental {
        return DB::transaction(function () use ($project, $data, $userId): ConstructionEquipmentRental {
            $equipment = ! empty($data['equipment_id'])
                ? ConstructionEquipment::query()->find((int) $data['equipment_id'])
                : null;
            $supplier = ! empty($data['supplier_id'])
                ? ConstructionSupplier::query()->find((int) $data['supplier_id'])
                : null;

            $equipmentName = trim((string) ($data['equipment_name'] ?? $equipment?->name ?? 'Alat Proyek'));
            $vendorName = trim((string) ($data['vendor_name'] ?? $supplier?->name ?? 'Vendor Sewa Alat'));
            $qty = max(0.01, (float) ($data['quantity'] ?? 1));
            $duration = max(0.01, (float) ($data['duration'] ?? 1));
            $unitRate = max(0, (int) ($data['unit_rate'] ?? $equipment?->default_daily_rate ?? 0));
            $totalCost = max(0, (int) round($qty * $duration * $unitRate));

            $startDate = Carbon::parse((string) $data['start_date']);
            $endDate = Carbon::parse((string) $data['end_date']);
            $paymentType = ($data['payment_type'] ?? 'cash') === 'credit' ? 'credit' : 'cash';
            $refNo = $this->finance->nextMonthlyRef('construction_equipment_rentals', 'SWA', $startDate);

            $rental = ConstructionEquipmentRental::query()->create([
                'ref_no' => $refNo,
                'project_id' => $project->id,
                'equipment_id' => $equipment?->id,
                'equipment_name' => $equipmentName !== '' ? $equipmentName : 'Alat Proyek',
                'supplier_id' => $supplier?->id,
                'vendor_name' => $vendorName !== '' ? $vendorName : 'Vendor Sewa Alat',
                'account_id' => $paymentType === 'cash' && ! empty($data['account_id']) ? (int) $data['account_id'] : null,
                'rental_unit' => (string) ($data['rental_unit'] ?? 'day'),
                'quantity' => $qty,
                'duration' => $duration,
                'unit_rate' => $unitRate,
                'total_cost' => $totalCost,
                'start_date' => $startDate->format('Y-m-d'),
                'end_date' => $endDate->format('Y-m-d'),
                'payment_type' => $paymentType,
                'due_date' => $paymentType === 'credit'
                    ? (! empty($data['due_date']) ? Carbon::parse((string) $data['due_date'])->format('Y-m-d') : $endDate->format('Y-m-d'))
                    : null,
                'status' => 'active',
                'notes' => ! empty($data['notes']) ? trim((string) $data['notes']) : null,
                'receipt_url' => $data['receipt_url'] ?? null,
                'created_by' => $userId,
            ]);

            if ($paymentType === 'cash' && $rental->account_id && $totalCost > 0) {
                $tx = $this->finance->recordTransaction([
                    'ref_no' => $refNo,
                    'account_id' => $rental->account_id,
                    'project_id' => $project->id,
                    'transaction_date' => $startDate->format('Y-m-d'),
                    'type' => 'expense',
                    'category' => 'sewa_alat',
                    'amount' => $totalCost,
                    'description' => "Sewa Alat ({$rental->vendor_name}) — {$rental->equipment_name}",
                    'receipt_url' => $rental->receipt_url,
                    'source_type' => 'equipment_rental',
                    'source_id' => $rental->id,
                ], $userId);
                $rental->update(['transaction_id' => $tx->id]);
            } elseif ($paymentType === 'credit' && $totalCost > 0) {
                ConstructionDebt::query()->create([
                    'ref_no' => $this->finance->nextMonthlyRef('construction_debts', 'HUT', $startDate),
                    'project_id' => $project->id,
                    'direction' => 'payable',
                    'category' => 'sewa_alat',
                    'supplier_id' => $supplier?->id,
                    'counterparty_name' => $rental->vendor_name,
                    'reference_number' => $refNo,
                    'transaction_date' => $startDate->format('Y-m-d'),
                    'due_date' => $rental->due_date?->format('Y-m-d') ?? $endDate->format('Y-m-d'),
                    'total_amount' => $totalCost,
                    'paid_amount' => 0,
                    'notes' => "Sewa Alat — {$rental->equipment_name}".($rental->notes ? " · {$rental->notes}" : ''),
                    'source_type' => 'equipment_rental',
                    'source_id' => $rental->id,
                    'created_by' => $userId,
                ]);
            }

            return $rental->load(['equipment', 'supplier', 'account', 'debt']);
        });
    }

    /**
     * Mark an active equipment rental as returned.
     */
    public function markEquipmentReturned(
        ConstructionEquipmentRental $rental,
        string $returnedDate,
        ?string $notes = null,
    ): ConstructionEquipmentRental {
        $rental->update([
            'status' => 'returned',
            'returned_at' => Carbon::parse($returnedDate)->format('Y-m-d'),
            'notes' => $notes !== null && trim($notes) !== ''
                ? trim(($rental->notes ? $rental->notes.' · ' : '').'Kembali: '.trim($notes))
                : $rental->notes,
        ]);

        return $rental;
    }

    /**
     * Delete an equipment rental and cleanly reverse linked ledger transaction or debt (+ payment transactions).
     */
    public function deleteEquipmentRental(ConstructionEquipmentRental $rental): void
    {
        DB::transaction(function () use ($rental): void {
            if ($rental->transaction_id) {
                ConstructionTransaction::query()->where('id', $rental->transaction_id)->delete();
            }

            $debt = ConstructionDebt::query()
                ->where('source_type', 'equipment_rental')
                ->where('source_id', $rental->id)
                ->first();

            if ($debt) {
                $txIds = $debt->payments()->pluck('transaction_id')->filter()->all();
                if (! empty($txIds)) {
                    ConstructionTransaction::query()->whereIn('id', $txIds)->delete();
                }
                $debt->delete();
            }

            $rental->delete();
        });
    }

    /**
     * Build Holsite-style comparative project report data with PPh 4(2) Final,
     * M1-M4 weekly sparklines, unfiltered Hutang Outstanding snapshot, and section slices.
     *
     * @return array<string, mixed>
     */
    public function buildProjectReportData(
        Project $project,
        string $dateFrom,
        string $dateTo,
        float $pphRate = 1.75,
    ): array {
        $from = Carbon::parse($dateFrom)->startOfDay();
        $to = Carbon::parse($dateTo)->endOfDay();
        if ($to->lt($from)) {
            $tmp = $from->copy();
            $from = $to->copy()->startOfDay();
            $to = $tmp->endOfDay();
        }

        $daysCount = max(1, (int) $from->diffInDays($to) + 1);
        $isFullCalendarMonth = $from->day === 1
            && $from->year === $to->year
            && $from->month === $to->month
            && $to->day === $from->copy()->endOfMonth()->day;

        if ($isFullCalendarMonth) {
            $prevFrom = $from->copy()->subMonthNoOverflow()->startOfMonth();
            $prevTo = $prevFrom->copy()->endOfMonth();
        } else {
            $prevTo = $from->copy()->subDay()->endOfDay();
            $prevFrom = $prevTo->copy()->subDays($daysCount - 1)->startOfDay();
        }

        $pphRateClamped = max(0.0, min(20.0, $pphRate));
        $current = $this->summarizePeriodPnL($project, $from, $to, $pphRateClamped);
        $previous = $this->summarizePeriodPnL($project, $prevFrom, $prevTo, $pphRateClamped);

        $pctDelta = fn (int $cur, int $prev): ?float => $prev === 0
            ? ($cur === 0 ? 0.0 : null)
            : round((($cur - $prev) / abs($prev)) * 100, 1);

        // Shared 4-bucket M1-M4 date windows inside [from, to]
        $buckets = [];
        $sparklines = [];
        $bucketRanges = [];
        for ($i = 0; $i < 4; $i++) {
            $bStart = $from->copy()->addDays((int) floor($daysCount * $i / 4))->startOfDay();
            $bEnd = $i === 3
                ? $to->copy()
                : $from->copy()->addDays((int) floor($daysCount * ($i + 1) / 4) - 1)->endOfDay();
            if ($bEnd->lt($bStart)) {
                $bEnd = $bStart->copy()->endOfDay();
            }
            $label = 'M'.($i + 1);
            $rangeLabel = $bStart->format('d M') === $bEnd->format('d M')
                ? $bStart->format('d M')
                : ($bStart->month === $bEnd->month
                    ? $bStart->format('d').'–'.$bEnd->format('d M')
                    : $bStart->format('d M').'–'.$bEnd->format('d M'));
            $buckets[] = ['label' => $label, 'range' => $rangeLabel, 'start' => $bStart, 'end' => $bEnd];
            $bucketRanges[] = ['label' => $label, 'range' => $rangeLabel];

            $pnl = $this->summarizePeriodPnL($project, $bStart, $bEnd, $pphRateClamped);
            $sparklines[] = [
                'label' => $label,
                'range' => $rangeLabel,
                'revenue' => $pnl['total_revenue'],
                'expenses' => $pnl['total_expenses'],
                'net_profit' => $pnl['net_profit'],
            ];
        }

        // Unfiltered Hutang Outstanding Snapshot
        $outstandingDebtsRaw = ConstructionDebt::query()
            ->where('project_id', $project->id)
            ->where('direction', 'payable')
            ->orderBy('due_date')
            ->get()
            ->filter(fn (ConstructionDebt $d): bool => $d->remainingAmount() > 0);

        $outstandingDebts = $outstandingDebtsRaw
            ->map(fn (ConstructionDebt $d): array => [
                'ref_no' => $d->ref_no,
                'category' => $d->category,
                'counterparty' => $d->counterparty_name,
                'due_date' => $d->due_date?->format('d M Y') ?? '-',
                'remaining_amount' => $d->remainingAmount(),
            ])->values()->all();

        $linkedSubcontractIds = ConstructionDebt::query()
            ->where('project_id', $project->id)
            ->where('direction', 'payable')
            ->where('source_type', 'subcontract')
            ->whereNotNull('source_id')
            ->pluck('source_id')
            ->map(fn ($id): int => (int) $id)
            ->all();

        $subcontractOutstanding = ConstructionSubcontract::query()
            ->with('payments')
            ->where('project_id', $project->id)
            ->whereIn('status', ['active', 'completed'])
            ->get()
            ->filter(fn (ConstructionSubcontract $s): bool => $s->remainingAmount() > 0 && ! in_array($s->id, $linkedSubcontractIds, true))
            ->map(fn (ConstructionSubcontract $s): array => [
                'ref_no' => $s->ref_no,
                'category' => 'subkon_spk',
                'counterparty' => $s->vendor_name.' — '.$s->scope_title,
                'due_date' => $s->end_date?->format('d M Y') ?? '-',
                'remaining_amount' => $s->remainingAmount(),
            ])->values()->all();

        $allOutstandingItems = array_merge($outstandingDebts, $subcontractOutstanding);
        $outstandingTotal = (int) collect($allOutstandingItems)->sum('remaining_amount');

        $categoryLabelMap = fn (string $cat): string => match ($cat) {
            'pembelian_material', 'material' => 'Hutang Pembelian Material',
            'subkon', 'subkon_spk' => 'Hutang Subkontraktor',
            'sewa_alat' => 'Hutang Sewa Alat',
            default => 'Hutang Lainnya',
        };
        $outstandingByCategory = collect($allOutstandingItems)
            ->groupBy(fn (array $it): string => $categoryLabelMap((string) $it['category']))
            ->map(fn ($grp, string $lbl): array => [
                'label' => $lbl,
                'amount' => (int) $grp->sum('remaining_amount'),
                'count' => $grp->count(),
            ])
            ->values()
            ->all();

        // 1. PURCHASES (filtered)
        $purchasesModels = ConstructionPurchase::query()
            ->with(['account:id,name', 'debt'])
            ->where('project_id', $project->id)
            ->whereDate('purchase_date', '>=', $from->format('Y-m-d'))
            ->whereDate('purchase_date', '<=', $to->format('Y-m-d'))
            ->orderByDesc('purchase_date')
            ->orderByDesc('id')
            ->get();

        $purchases = $purchasesModels->map(function (ConstructionPurchase $p): array {
            $total = (int) $p->total_amount;
            $debt = $p->debt;
            $paid = $p->payment_type === 'cash'
                ? $total
                : ($debt ? min($total, (int) $debt->paid_amount) : 0);
            $remaining = max(0, $total - $paid);
            $status = $remaining <= 0 ? 'Paid' : ($paid > 0 ? 'Partial' : 'Unpaid');

            return [
                'ref_no' => $p->ref_no,
                'date' => $p->purchase_date->format('d M Y'),
                'invoice_number' => $p->invoice_number ?: '-',
                'supplier_name' => $p->supplier_name,
                'subtotal' => (int) ($p->subtotal ?: $total),
                'discount_amount' => (int) $p->discount_amount,
                'tax_amount' => 0,
                'total_amount' => $total,
                'paid_amount' => $paid,
                'remaining_amount' => $remaining,
                'account_name' => $p->account?->name ?: ($p->payment_type === 'credit' ? 'Hutang / Tempo' : 'Kas/Bank'),
                'payment_type' => $p->payment_type,
                'status_label' => $status,
            ];
        })->values()->all();

        $purchaseSparkOrders = [];
        $purchaseSparkValues = [];
        foreach ($buckets as $b) {
            $inB = $purchasesModels->filter(fn (ConstructionPurchase $p): bool => $p->purchase_date->between($b['start'], $b['end']));
            $purchaseSparkOrders[] = ['label' => $b['label'], 'range' => $b['range'], 'value' => $inB->count()];
            $purchaseSparkValues[] = ['label' => $b['label'], 'range' => $b['range'], 'value' => (int) $inB->sum('total_amount')];
        }

        // 2. ATTENDANCE (filtered)
        $attendanceModels = ConstructionWorkerAttendance::query()
            ->with('worker:id,code,name,role_type')
            ->where('project_id', $project->id)
            ->whereDate('attendance_date', '>=', $from->format('Y-m-d'))
            ->whereDate('attendance_date', '<=', $to->format('Y-m-d'))
            ->orderByDesc('attendance_date')
            ->orderBy('worker_id')
            ->get();

        $roleLabelOf = fn (?string $rt): string => ConstructionWorker::ROLE_TYPES[$rt ?? ''] ?? ucfirst((string) ($rt ?: 'Pekerja'));
        $attStatusLabelOf = fn (string $st): string => match ($st) {
            'present' => 'hadir',
            'half_day' => 'setengah hari',
            'sick' => 'sakit',
            'permit' => 'izin',
            'absent' => 'alpa',
            default => $st,
        };

        $attendanceSummary = $attendanceModels
            ->groupBy('worker_id')
            ->map(function ($group) use ($roleLabelOf): array {
                $first = $group->first();
                $h = $group->whereIn('status', ['present', 'half_day'])->count();
                $s = $group->where('status', 'sick')->count();
                $i = $group->where('status', 'permit')->count();
                $a = $group->where('status', 'absent')->count();

                return [
                    'worker_code' => $first?->worker?->code ?? '',
                    'worker_name' => $first?->worker?->name ?? 'Pekerja',
                    'role_label' => $roleLabelOf($first?->worker?->role_type),
                    'h' => $h,
                    's' => $s,
                    'i' => $i,
                    'a' => $a,
                    'total_days' => $h + $s + $i + $a,
                    'overtime_hours' => round((float) $group->sum('overtime_hours'), 2),
                    'total_wage' => (int) $group->sum('total_wage'),
                ];
            })->sortBy('worker_name')->values()->all();

        $attendanceDaily = $attendanceModels->map(fn (ConstructionWorkerAttendance $att): array => [
            'id' => $att->id,
            'date' => $att->attendance_date->format('d M Y'),
            'worker_name' => $att->worker?->name ?? 'Pekerja',
            'role_label' => $roleLabelOf($att->worker?->role_type),
            'status' => $att->status,
            'status_label' => $attStatusLabelOf($att->status),
            'clock_in' => $att->clock_in ? substr((string) $att->clock_in, 0, 5) : '-',
            'clock_out' => $att->clock_out ? substr((string) $att->clock_out, 0, 5) : '-',
            'overtime_hours' => round((float) $att->overtime_hours, 2),
            'overtime_wage' => (int) $att->overtime_wage,
            'total_wage' => (int) $att->total_wage,
        ])->values()->all();

        $registeredWorkerIds = ConstructionProjectWorker::query()
            ->where('project_id', $project->id)
            ->where('is_active', true)
            ->pluck('worker_id')
            ->all();
        $registeredWorkersCount = max(count($registeredWorkerIds), count($attendanceSummary));

        $fullAttendanceWorkers = 0;
        $partialAttendanceWorkers = 0;
        $zeroAttendanceWorkers = 0;
        $seenSummaryWorkerIds = [];
        foreach ($attendanceModels->groupBy('worker_id') as $wId => $wRows) {
            $seenSummaryWorkerIds[] = (int) $wId;
            $presentCnt = $wRows->whereIn('status', ['present', 'half_day'])->count();
            $absentCnt = $wRows->whereIn('status', ['sick', 'permit', 'absent'])->count();
            if ($presentCnt > 0 && $absentCnt === 0) {
                $fullAttendanceWorkers++;
            } elseif ($presentCnt > 0) {
                $partialAttendanceWorkers++;
            } else {
                $zeroAttendanceWorkers++;
            }
        }
        $neverRecordedCount = max(0, count(array_diff($registeredWorkerIds, $seenSummaryWorkerIds)));
        $zeroAttendanceWorkers += $neverRecordedCount;

        $attSparkPresent = [];
        $attSparkAbsent = [];
        $attSparkOvertime = [];
        foreach ($buckets as $b) {
            $inB = $attendanceModels->filter(fn (ConstructionWorkerAttendance $att): bool => $att->attendance_date->between($b['start'], $b['end']));
            $attSparkPresent[] = ['label' => $b['label'], 'range' => $b['range'], 'value' => $inB->whereIn('status', ['present', 'half_day'])->count()];
            $attSparkAbsent[] = ['label' => $b['label'], 'range' => $b['range'], 'value' => $inB->whereIn('status', ['sick', 'permit', 'absent'])->count()];
            $attSparkOvertime[] = ['label' => $b['label'], 'range' => $b['range'], 'value' => round((float) $inB->sum('overtime_hours'), 1)];
        }

        // 3. PAYROLL (filtered by period_end to align with Holsite accrual period)
        $payrollModels = ConstructionWagePayroll::query()
            ->with(['items.worker:id,ptkp_status,role_type'])
            ->where('project_id', $project->id)
            ->whereDate('period_end', '>=', $from->format('Y-m-d'))
            ->whereDate('period_end', '<=', $to->format('Y-m-d'))
            ->orderByDesc('period_end')
            ->orderByDesc('id')
            ->get();

        $payrolls = $payrollModels->map(fn (ConstructionWagePayroll $pay): array => [
            'ref_no' => $pay->ref_no,
            'date' => $pay->payment_date->format('d M Y'),
            'period' => $pay->period_start->format('d M').' – '.$pay->period_end->format('d M Y'),
            'gross_total' => (int) $pay->gross_total,
            'kasbon_deduction_total' => (int) $pay->kasbon_deduction_total,
            'net_paid_total' => (int) $pay->net_paid_total,
        ])->values()->all();

        $payrollItems = [];
        $withDeductionCount = 0;
        $withoutDeductionCount = 0;
        foreach ($payrollModels as $pay) {
            $cycleLabel = match ($pay->cycle_type) {
                'monthly' => 'Bulanan',
                'daily' => 'Harian',
                default => 'Mingguan',
            };
            foreach ($pay->items as $pi) {
                /** @var ConstructionWagePayrollItem $pi */
                $ded = (int) $pi->kasbon_deduction + (int) $pi->other_deduction + (int) $pi->pph21_amount;
                if ($ded > 0) {
                    $withDeductionCount++;
                } else {
                    $withoutDeductionCount++;
                }
                $payrollItems[] = [
                    'id' => $pi->id,
                    'period_end' => $pay->period_end->format('Y-m-d'),
                    'period_end_formatted' => $pay->period_end->format('d M Y'),
                    'worker_name' => $pi->worker_name,
                    'role_label' => $pi->role_label ?: $roleLabelOf($pi->worker?->role_type),
                    'ptkp_status' => $pi->worker?->ptkp_status ?: 'TK/0',
                    'cycle_label' => $cycleLabel,
                    'gross_wage' => (int) $pi->gross_wage,
                    'kasbon_deduction' => (int) $pi->kasbon_deduction,
                    'net_wage' => (int) $pi->net_wage,
                    'status_label' => 'Paid',
                    'payment_date_formatted' => $pay->payment_date->format('d M Y'),
                ];
            }
        }

        $payrollSparkCount = [];
        $payrollSparkGross = [];
        $payrollSparkNet = [];
        foreach ($buckets as $b) {
            $inB = $payrollModels->filter(fn (ConstructionWagePayroll $p): bool => $p->period_end->between($b['start'], $b['end']));
            $itemCountB = (int) $inB->sum(fn (ConstructionWagePayroll $p): int => $p->items->count());
            $payrollSparkCount[] = ['label' => $b['label'], 'range' => $b['range'], 'value' => $itemCountB];
            $payrollSparkGross[] = ['label' => $b['label'], 'range' => $b['range'], 'value' => (int) $inB->sum('gross_total')];
            $payrollSparkNet[] = ['label' => $b['label'], 'range' => $b['range'], 'value' => (int) $inB->sum('net_paid_total')];
        }

        // 4. CLIENT PAYMENTS (filtered)
        $paymentModels = $project->constructionClientPayments()
            ->with(['term:id,name', 'account:id,name'])
            ->whereDate('payment_date', '>=', $from->format('Y-m-d'))
            ->whereDate('payment_date', '<=', $to->format('Y-m-d'))
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->get();

        $classifyPaymentCategory = function ($cp): string {
            $termName = mb_strtolower((string) ($cp->term?->name ?? ''));
            if (str_contains($termName, 'retensi')) {
                return 'Retensi';
            }
            if ($cp->term_id) {
                return 'Termin';
            }

            return 'Lainnya';
        };

        $payments = $paymentModels->map(fn ($cp): array => [
            'ref_no' => $cp->ref_no,
            'date' => $cp->payment_date->format('d M Y'),
            'client_name' => $project->client_name ?: '-',
            'category_label' => $classifyPaymentCategory($cp),
            'term_name' => $cp->term?->name ?? 'Termin',
            'account_name' => $cp->account?->name ?? 'Kas/Bank',
            'reference_number' => $cp->reference_number ?: '-',
            'amount' => (int) $cp->amount,
        ])->values()->all();

        $terminPayments = $paymentModels->filter(fn ($cp): bool => $classifyPaymentCategory($cp) === 'Termin');
        $retentionPayments = $paymentModels->filter(fn ($cp): bool => $classifyPaymentCategory($cp) === 'Retensi');
        $otherPayments = $paymentModels->filter(fn ($cp): bool => $classifyPaymentCategory($cp) === 'Lainnya');

        $paySparkReceived = [];
        foreach ($buckets as $b) {
            $inB = $paymentModels->filter(fn ($cp): bool => $cp->payment_date->between($b['start'], $b['end']));
            $paySparkReceived[] = ['label' => $b['label'], 'range' => $b['range'], 'value' => (int) $inB->sum('amount')];
        }

        // 5. SUBCONTRACTS
        $subcontractModels = ConstructionSubcontract::query()
            ->with(['terms', 'payments'])
            ->where('project_id', $project->id)
            ->orderByDesc('start_date')
            ->get();

        $subcontracts = $subcontractModels->map(function (ConstructionSubcontract $s) use ($from, $to): array {
            $paidInPeriod = (int) $s->payments
                ->filter(fn ($sp): bool => $sp->payment_date && $sp->payment_date->between($from, $to))
                ->sum('amount');
            $retentionAmount = (int) round((int) $s->contract_value * ((float) $s->retention_percent / 100));
            $termsTotal = $s->terms->count();
            $termsPaid = $s->terms->filter(fn ($t): bool => $s->payments->where('term_id', $t->id)->sum('amount') >= (int) $t->amount && (int) $t->amount > 0)->count();

            return [
                'ref_no' => $s->ref_no,
                'vendor_name' => $s->vendor_name,
                'scope_title' => $s->scope_title,
                'start_date' => $s->start_date->format('d M Y'),
                'end_date' => $s->end_date?->format('d M Y') ?? '-',
                'status' => $s->status,
                'status_label' => match ($s->status) {
                    'completed' => 'Selesai',
                    'cancelled' => 'Dibatalkan',
                    default => 'Aktif',
                },
                'progress_percent' => (int) $s->progress_percent,
                'contract_value' => (int) $s->contract_value,
                'paid_amount' => $s->paidAmount(),
                'paid_in_period' => $paidInPeriod,
                'remaining_amount' => $s->remainingAmount(),
                'retention_percent' => (float) $s->retention_percent,
                'retention_amount' => $retentionAmount,
                'terms_paid_count' => $termsPaid,
                'terms_total_count' => $termsTotal,
            ];
        })->values()->all();

        $subTotalVal = (int) $subcontractModels->sum('contract_value');
        $subPaidInPeriod = (int) collect($subcontracts)->sum('paid_in_period');
        $subRemainingTotal = (int) collect($subcontracts)->sum('remaining_amount');
        $subSparkContracts = [];
        foreach ($buckets as $b) {
            $cntB = $subcontractModels->filter(fn (ConstructionSubcontract $s): bool => $s->start_date->between($b['start'], $b['end']))->count();
            $subSparkContracts[] = ['label' => $b['label'], 'range' => $b['range'], 'value' => $cntB];
        }

        // 6. EQUIPMENT RENTALS
        $equipmentModels = ConstructionEquipmentRental::query()
            ->with('debt')
            ->where('project_id', $project->id)
            ->whereDate('start_date', '>=', $from->format('Y-m-d'))
            ->whereDate('start_date', '<=', $to->format('Y-m-d'))
            ->orderByDesc('start_date')
            ->get();

        $equipments = $equipmentModels->map(function (ConstructionEquipmentRental $r): array {
            $total = (int) $r->total_cost;
            $paid = $r->payment_type === 'cash'
                ? $total
                : ($r->debt ? min($total, (int) $r->debt->paid_amount) : 0);
            $rem = max(0, $total - $paid);

            return [
                'ref_no' => $r->ref_no,
                'equipment_name' => $r->equipment_name,
                'vendor_name' => $r->vendor_name,
                'quantity' => (float) $r->quantity,
                'unit_rate' => (int) $r->unit_rate,
                'rental_unit_label' => ConstructionEquipmentRental::RENTAL_UNITS[$r->rental_unit] ?? $r->rental_unit,
                'start_date' => $r->start_date->format('d M Y'),
                'end_date' => $r->end_date->format('d M Y'),
                'period' => $r->start_date->format('d M').' – '.$r->end_date->format('d M Y'),
                'status' => $r->status,
                'status_label' => ConstructionEquipmentRental::STATUSES[$r->status] ?? $r->status,
                'total_cost' => $total,
                'paid_in_period' => $paid,
                'remaining_amount' => $rem,
            ];
        })->values()->all();

        $eqSparkRentals = [];
        foreach ($buckets as $b) {
            $cntB = $equipmentModels->filter(fn (ConstructionEquipmentRental $r): bool => $r->start_date->between($b['start'], $b['end']))->count();
            $eqSparkRentals[] = ['label' => $b['label'], 'range' => $b['range'], 'value' => $cntB];
        }

        $contractValue = (int) ($project->estimated_budget ?? 0);
        $payrollGrossTotal = (int) $payrollModels->sum('gross_total');
        $payrollDeductionTotal = (int) $payrollModels->sum('kasbon_deduction_total')
            + (int) $payrollModels->sum('other_deduction_total')
            + (int) $payrollModels->sum('pph21_total');
        $payrollNetTotal = (int) $payrollModels->sum('net_paid_total');

        $eqEstimateTotal = (int) collect($equipments)->sum('total_cost');
        $eqPaidTotal = (int) collect($equipments)->sum('paid_in_period');
        $eqRemainingTotal = (int) collect($equipments)->sum('remaining_amount');

        return [
            'date_from' => $from->format('Y-m-d'),
            'date_to' => $to->format('Y-m-d'),
            'prev_from' => $prevFrom->format('Y-m-d'),
            'prev_to' => $prevTo->format('Y-m-d'),
            'pph_rate' => $pphRateClamped,
            'contract_value' => $contractValue,
            'current' => $current,
            'previous' => $previous,
            'deltas' => [
                'total_revenue' => $pctDelta($current['total_revenue'], $previous['total_revenue']),
                'pembelian_material' => $pctDelta($current['pembelian_material'], $previous['pembelian_material']),
                'gaji_upah' => $pctDelta($current['gaji_upah'], $previous['gaji_upah']),
                'subkon' => $pctDelta($current['subkon'], $previous['subkon']),
                'sewa_alat' => $pctDelta($current['sewa_alat'], $previous['sewa_alat']),
                'operasional' => $pctDelta($current['operasional'], $previous['operasional']),
                'pph_final' => $pctDelta($current['pph_final'], $previous['pph_final']),
                'total_expenses' => $pctDelta($current['total_expenses'], $previous['total_expenses']),
                'net_profit' => $pctDelta($current['net_profit'], $previous['net_profit']),
            ],
            'margin_percent' => $current['total_revenue'] > 0
                ? round(($current['net_profit'] / $current['total_revenue']) * 100, 1)
                : 0.0,
            'cost_to_contract_percent' => $contractValue > 0
                ? round(($current['total_expenses'] / $contractValue) * 100, 1)
                : 0.0,
            'sparklines' => $sparklines,
            'bucket_ranges' => $bucketRanges,
            'outstanding_liabilities' => [
                'items' => $allOutstandingItems,
                'by_category' => $outstandingByCategory,
                'total' => $outstandingTotal,
            ],
            'section_kpis' => [
                'purchases' => [
                    'total_orders' => $purchasesModels->count(),
                    'total_value' => (int) $purchasesModels->sum('total_amount'),
                    'total_tax' => 0,
                    'unpaid_remaining' => (int) collect($purchases)->sum('remaining_amount'),
                    'sparkline_orders' => $purchaseSparkOrders,
                    'sparkline_values' => $purchaseSparkValues,
                ],
                'attendance' => [
                    'present_records' => $attendanceModels->whereIn('status', ['present', 'half_day'])->count(),
                    'absent_records' => $attendanceModels->whereIn('status', ['sick', 'permit', 'absent'])->count(),
                    'total_overtime_hours' => round((float) $attendanceModels->sum('overtime_hours'), 1),
                    'registered_workers' => $registeredWorkersCount,
                    'full_attendance_workers' => $fullAttendanceWorkers,
                    'partial_attendance_workers' => $partialAttendanceWorkers,
                    'zero_attendance_workers' => $zeroAttendanceWorkers,
                    'sparkline_present' => $attSparkPresent,
                    'sparkline_absent' => $attSparkAbsent,
                    'sparkline_overtime' => $attSparkOvertime,
                ],
                'payroll' => [
                    'total_items' => count($payrollItems),
                    'gross_total' => $payrollGrossTotal,
                    'deduction_total' => $payrollDeductionTotal,
                    'net_total' => $payrollNetTotal,
                    'with_deduction_count' => $withDeductionCount,
                    'without_deduction_count' => $withoutDeductionCount,
                    'sparkline_count' => $payrollSparkCount,
                    'sparkline_gross' => $payrollSparkGross,
                    'sparkline_net' => $payrollSparkNet,
                ],
                'payments' => [
                    'total_received' => (int) $paymentModels->sum('amount'),
                    'tx_count' => $paymentModels->count(),
                    'termin_total' => (int) $terminPayments->sum('amount'),
                    'termin_count' => $terminPayments->count(),
                    'termin_avg' => $terminPayments->count() > 0 ? (int) round($terminPayments->avg('amount')) : 0,
                    'retention_total' => (int) $retentionPayments->sum('amount'),
                    'retention_count' => $retentionPayments->count(),
                    'retention_avg' => $retentionPayments->count() > 0 ? (int) round($retentionPayments->avg('amount')) : 0,
                    'other_total' => (int) $otherPayments->sum('amount'),
                    'other_count' => $otherPayments->count(),
                    'other_avg' => $otherPayments->count() > 0 ? (int) round($otherPayments->avg('amount')) : 0,
                    'sparkline_received' => $paySparkReceived,
                ],
                'subcontracts' => [
                    'total_contracts' => $subcontractModels->count(),
                    'completed_contracts' => $subcontractModels->where('status', 'completed')->count(),
                    'total_value' => $subTotalVal,
                    'avg_value' => $subcontractModels->count() > 0 ? (int) round($subcontractModels->avg('contract_value')) : 0,
                    'paid_in_period' => $subPaidInPeriod,
                    'paid_percent' => $subTotalVal > 0 ? round(($subPaidInPeriod / $subTotalVal) * 100, 0) : 0,
                    'fully_paid_count' => collect($subcontracts)->filter(fn (array $s): bool => $s['remaining_amount'] <= 0)->count(),
                    'remaining_total' => $subRemainingTotal,
                    'remaining_percent' => $subTotalVal > 0 ? round(($subRemainingTotal / $subTotalVal) * 100, 0) : 0,
                    'unpaid_count' => collect($subcontracts)->filter(fn (array $s): bool => $s['remaining_amount'] > 0)->count(),
                    'sparkline_contracts' => $subSparkContracts,
                ],
                'equipment' => [
                    'total_rentals' => count($equipments),
                    'total_estimate' => $eqEstimateTotal,
                    'remaining_total' => $eqRemainingTotal,
                    'paid_in_period' => $eqPaidTotal,
                    'sparkline_rentals' => $eqSparkRentals,
                ],
            ],
            'slices' => [
                'purchases' => $purchases,
                'attendance' => $attendanceSummary,
                'attendance_daily' => $attendanceDaily,
                'payrolls' => $payrolls,
                'payroll_items' => $payrollItems,
                'payments' => $payments,
                'subcontracts' => $subcontracts,
                'equipments' => $equipments,
            ],
        ];
    }

    /**
     * Summarize revenue, expenses, and PPh 4(2) Final for a project within [from, to].
     *
     * @return array{
     *     pembayaran_klien: int,
     *     other_income: int,
     *     total_revenue: int,
     *     pembelian_material: int,
     *     gaji_upah: int,
     *     subkon: int,
     *     sewa_alat: int,
     *     operasional: int,
     *     pph_final: int,
     *     total_expenses: int,
     *     net_profit: int
     * }
     */
    private function summarizePeriodPnL(Project $project, Carbon $from, Carbon $to, float $pphRate): array
    {
        $txs = ConstructionTransaction::query()
            ->where('project_id', $project->id)
            ->whereIn('type', ['income', 'expense'])
            ->whereDate('transaction_date', '>=', $from->format('Y-m-d'))
            ->whereDate('transaction_date', '<=', $to->format('Y-m-d'))
            ->get(['type', 'category', 'amount', 'source_type']);

        $clientIncome = 0;
        $otherIncome = 0;
        $material = 0;
        $manualLabor = 0;
        $subkon = 0;
        $equipment = 0;
        $operational = 0;

        foreach ($txs as $tx) {
            $amt = (int) $tx->amount;
            if ($tx->type === 'income') {
                if ($tx->category === 'pembayaran_klien') {
                    $clientIncome += $amt;
                } else {
                    $otherIncome += $amt;
                }
            } elseif ($tx->type === 'expense') {
                match ($tx->category) {
                    'pembelian_material' => $material += $amt,
                    'gaji_upah' => ($tx->source_type !== 'wage_payroll') ? $manualLabor += $amt : null,
                    'kasbon' => null,
                    'subkon' => $subkon += $amt,
                    'sewa_alat' => $equipment += $amt,
                    default => $operational += $amt,
                };
            }
        }

        // Align Gaji & Upah accrual period with Holsite: attribute payroll gross_total by period_end
        $payrollGross = (int) ConstructionWagePayroll::query()
            ->where('project_id', $project->id)
            ->whereDate('period_end', '>=', $from->format('Y-m-d'))
            ->whereDate('period_end', '<=', $to->format('Y-m-d'))
            ->sum('gross_total');

        $labor = $payrollGross + $manualLabor;
        $totalRevenue = $clientIncome + $otherIncome;
        $pphFinal = (int) round($totalRevenue * ($pphRate / 100));
        $totalExpenses = $material + $labor + $subkon + $equipment + $operational + $pphFinal;

        return [
            'pembayaran_klien' => $clientIncome,
            'other_income' => $otherIncome,
            'total_revenue' => $totalRevenue,
            'pembelian_material' => $material,
            'gaji_upah' => $labor,
            'subkon' => $subkon,
            'sewa_alat' => $equipment,
            'operasional' => $operational,
            'pph_final' => $pphFinal,
            'total_expenses' => $totalExpenses,
            'net_profit' => $totalRevenue - $totalExpenses,
        ];
    }
}
