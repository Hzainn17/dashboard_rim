<?php

namespace App\Services;

use App\Models\ConstructionDebt;
use App\Models\ConstructionEquipment;
use App\Models\ConstructionEquipmentRental;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionSubcontract;
use App\Models\ConstructionSubcontractPayment;
use App\Models\ConstructionSubcontractProgress;
use App\Models\ConstructionSubcontractTerm;
use App\Models\ConstructionSupplier;
use App\Models\ConstructionTransaction;
use App\Models\ConstructionWagePayroll;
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

            $subcontract = ConstructionSubcontract::query()->create([
                'ref_no' => $this->finance->nextMonthlyRef('construction_subcontracts', 'SPK', $startDate),
                'project_id' => $project->id,
                'supplier_id' => $supplier?->id,
                'vendor_name' => $vendorName,
                'contract_type' => (string) ($data['contract_type'] ?? 'borongan'),
                'scope_title' => trim((string) $data['scope_title']),
                'scope_notes' => ! empty($data['scope_notes']) ? trim((string) $data['scope_notes']) : null,
                'contract_value' => (int) ($data['contract_value'] ?? 0),
                'retention_percent' => (float) ($data['retention_percent'] ?? 0),
                'progress_percent' => 0,
                'start_date' => $startDate->format('Y-m-d'),
                'end_date' => ! empty($data['end_date']) ? Carbon::parse((string) $data['end_date'])->format('Y-m-d') : null,
                'status' => 'active',
                'created_by' => $userId,
            ]);

            foreach ($data['terms'] ?? [] as $idx => $term) {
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

            return $subcontract->load(['terms', 'payments', 'progressLogs']);
        });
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

        $subcontract->update([
            'supplier_id' => $supplier?->id ?? $subcontract->supplier_id,
            'vendor_name' => $vendorName !== '' ? $vendorName : $subcontract->vendor_name,
            'contract_type' => $data['contract_type'] ?? $subcontract->contract_type,
            'scope_title' => isset($data['scope_title']) ? trim((string) $data['scope_title']) : $subcontract->scope_title,
            'scope_notes' => array_key_exists('scope_notes', $data) ? ($data['scope_notes'] ? trim((string) $data['scope_notes']) : null) : $subcontract->scope_notes,
            'contract_value' => (int) ($data['contract_value'] ?? $subcontract->contract_value),
            'retention_percent' => (float) ($data['retention_percent'] ?? $subcontract->retention_percent),
            'start_date' => ! empty($data['start_date']) ? Carbon::parse((string) $data['start_date'])->format('Y-m-d') : $subcontract->start_date,
            'end_date' => array_key_exists('end_date', $data) ? ($data['end_date'] ? Carbon::parse((string) $data['end_date'])->format('Y-m-d') : null) : $subcontract->end_date,
            'status' => $data['status'] ?? $subcontract->status,
        ]);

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

            $tx = $this->finance->recordTransaction([
                'ref_no' => $refNo,
                'account_id' => (int) $data['account_id'],
                'project_id' => $subcontract->project_id,
                'transaction_date' => $date->format('Y-m-d'),
                'type' => 'expense',
                'category' => 'subkon',
                'amount' => $amount,
                'description' => "Pembayaran Subkon ({$subcontract->ref_no}) — {$term->name} ({$subcontract->vendor_name})",
                'receipt_url' => $data['proof_url'] ?? null,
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
                'proof_url' => $data['proof_url'] ?? null,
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
        $prevTo = $from->copy()->subDay()->endOfDay();
        $prevFrom = $prevTo->copy()->subDays($daysCount - 1)->startOfDay();

        $pphRateClamped = max(0.0, min(20.0, $pphRate));
        $current = $this->summarizePeriodPnL($project, $from, $to, $pphRateClamped);
        $previous = $this->summarizePeriodPnL($project, $prevFrom, $prevTo, $pphRateClamped);

        $pctDelta = fn (int $cur, int $prev): ?float => $prev === 0
            ? ($cur === 0 ? 0.0 : null)
            : round((($cur - $prev) / abs($prev)) * 100, 1);

        // 4-bucket M1-M4 sparkline inside [from, to]
        $sparklines = [];
        for ($i = 0; $i < 4; $i++) {
            $bStart = $from->copy()->addDays((int) floor($daysCount * $i / 4))->startOfDay();
            $bEnd = $i === 3
                ? $to->copy()
                : $from->copy()->addDays((int) floor($daysCount * ($i + 1) / 4) - 1)->endOfDay();
            if ($bEnd->lt($bStart)) {
                $bEnd = $bStart->copy()->endOfDay();
            }
            $pnl = $this->summarizePeriodPnL($project, $bStart, $bEnd, $pphRateClamped);
            $sparklines[] = [
                'label' => 'M'.($i + 1),
                'revenue' => $pnl['total_revenue'],
                'expenses' => $pnl['total_expenses'],
                'net_profit' => $pnl['net_profit'],
            ];
        }

        // Unfiltered Hutang Outstanding Snapshot
        $outstandingDebts = ConstructionDebt::query()
            ->where('project_id', $project->id)
            ->where('direction', 'payable')
            ->orderBy('due_date')
            ->get()
            ->filter(fn (ConstructionDebt $d): bool => $d->remainingAmount() > 0)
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

        $outstandingTotal = (int) collect($outstandingDebts)->sum('remaining_amount')
            + (int) collect($subcontractOutstanding)->sum('remaining_amount');

        // Filtered section slices
        $purchases = ConstructionPurchase::query()
            ->where('project_id', $project->id)
            ->whereDate('purchase_date', '>=', $from->format('Y-m-d'))
            ->whereDate('purchase_date', '<=', $to->format('Y-m-d'))
            ->orderByDesc('purchase_date')
            ->get()
            ->map(fn (ConstructionPurchase $p): array => [
                'ref_no' => $p->ref_no,
                'date' => $p->purchase_date->format('d M Y'),
                'supplier_name' => $p->supplier_name,
                'payment_type' => $p->payment_type,
                'total_amount' => (int) $p->total_amount,
            ])->values()->all();

        $attendanceSummary = ConstructionWorkerAttendance::query()
            ->with('worker:id,code,name,role_type')
            ->where('project_id', $project->id)
            ->whereDate('attendance_date', '>=', $from->format('Y-m-d'))
            ->whereDate('attendance_date', '<=', $to->format('Y-m-d'))
            ->get()
            ->groupBy('worker_id')
            ->map(function ($group): array {
                $first = $group->first();

                return [
                    'worker_code' => $first?->worker?->code ?? '',
                    'worker_name' => $first?->worker?->name ?? 'Pekerja',
                    'h' => $group->whereIn('status', ['present', 'half_day'])->count(),
                    's' => $group->where('status', 'sick')->count(),
                    'i' => $group->where('status', 'permit')->count(),
                    'a' => $group->where('status', 'absent')->count(),
                    'overtime_hours' => round((float) $group->sum('overtime_hours'), 2),
                    'total_wage' => (int) $group->sum('total_wage'),
                ];
            })->values()->all();

        $payrolls = ConstructionWagePayroll::query()
            ->where('project_id', $project->id)
            ->whereDate('payment_date', '>=', $from->format('Y-m-d'))
            ->whereDate('payment_date', '<=', $to->format('Y-m-d'))
            ->orderByDesc('payment_date')
            ->get()
            ->map(fn (ConstructionWagePayroll $pay): array => [
                'ref_no' => $pay->ref_no,
                'date' => $pay->payment_date->format('d M Y'),
                'period' => $pay->period_start->format('d M').' – '.$pay->period_end->format('d M Y'),
                'gross_total' => (int) $pay->gross_total,
                'kasbon_deduction_total' => (int) $pay->kasbon_deduction_total,
                'net_paid_total' => (int) $pay->net_paid_total,
            ])->values()->all();

        $payments = $project->constructionClientPayments()
            ->with(['term:id,name', 'account:id,name'])
            ->whereDate('payment_date', '>=', $from->format('Y-m-d'))
            ->whereDate('payment_date', '<=', $to->format('Y-m-d'))
            ->get()
            ->map(fn ($cp): array => [
                'ref_no' => $cp->ref_no,
                'date' => $cp->payment_date->format('d M Y'),
                'term_name' => $cp->term?->name ?? 'Termin',
                'account_name' => $cp->account?->name ?? 'Kas/Bank',
                'amount' => (int) $cp->amount,
            ])->values()->all();

        $subcontracts = ConstructionSubcontract::query()
            ->with('payments')
            ->where('project_id', $project->id)
            ->orderByDesc('start_date')
            ->get()
            ->map(fn (ConstructionSubcontract $s): array => [
                'ref_no' => $s->ref_no,
                'vendor_name' => $s->vendor_name,
                'scope_title' => $s->scope_title,
                'status' => $s->status,
                'progress_percent' => (int) $s->progress_percent,
                'contract_value' => (int) $s->contract_value,
                'paid_amount' => $s->paidAmount(),
                'remaining_amount' => $s->remainingAmount(),
            ])->values()->all();

        $equipments = ConstructionEquipmentRental::query()
            ->where('project_id', $project->id)
            ->whereDate('start_date', '>=', $from->format('Y-m-d'))
            ->whereDate('start_date', '<=', $to->format('Y-m-d'))
            ->orderByDesc('start_date')
            ->get()
            ->map(fn (ConstructionEquipmentRental $r): array => [
                'ref_no' => $r->ref_no,
                'equipment_name' => $r->equipment_name,
                'vendor_name' => $r->vendor_name,
                'period' => $r->start_date->format('d M').' – '.$r->end_date->format('d M Y'),
                'status' => $r->status,
                'total_cost' => (int) $r->total_cost,
            ])->values()->all();

        $contractValue = (int) ($project->estimated_budget ?? 0);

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
            'outstanding_liabilities' => [
                'items' => array_merge($outstandingDebts, $subcontractOutstanding),
                'total' => $outstandingTotal,
            ],
            'slices' => [
                'purchases' => $purchases,
                'attendance' => $attendanceSummary,
                'payrolls' => $payrolls,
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
            ->get(['type', 'category', 'amount']);

        $clientIncome = 0;
        $otherIncome = 0;
        $material = 0;
        $labor = 0;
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
                    'gaji_upah', 'kasbon' => $labor += $amt,
                    'subkon' => $subkon += $amt,
                    'sewa_alat' => $equipment += $amt,
                    default => $operational += $amt,
                };
            }
        }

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
