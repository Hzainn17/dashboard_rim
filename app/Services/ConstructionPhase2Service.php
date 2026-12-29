<?php

namespace App\Services;

use App\Models\ConstructionAdvanceDeduction;
use App\Models\ConstructionDailyReport;
use App\Models\ConstructionProjectWorker;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionTransaction;
use App\Models\ConstructionWagePayroll;
use App\Models\ConstructionWagePayrollItem;
use App\Models\ConstructionWorker;
use App\Models\ConstructionWorkerAdvance;
use App\Models\ConstructionWorkerAttendance;
use App\Models\Project;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ConstructionPhase2Service
{
    public function __construct(public ConstructionFinanceService $finance) {}

    /**
     * Save or update a daily attendance batch for workers on a project.
     * Supports 2-step Holsite workflow ('check_in', 'check_out') or combined 'full' mode.
     *
     * @param  list<array<string, mixed>>  $entries
     */
    public function saveDailyAttendanceBatch(
        Project $project,
        string $date,
        array $entries,
        ?int $userId = null,
        string $mode = 'full',
    ): int {
        $normalizedDate = Carbon::parse($date)->format('Y-m-d');
        $effectiveMode = in_array($mode, ['full', 'check_in', 'check_out'], true) ? $mode : 'full';

        return DB::transaction(function () use ($project, $normalizedDate, $entries, $userId, $effectiveMode): int {
            $assignments = ConstructionProjectWorker::query()
                ->with('worker')
                ->where('project_id', $project->id)
                ->get()
                ->keyBy('worker_id');

            $savedCount = 0;

            foreach ($entries as $entry) {
                $workerId = (int) $entry['worker_id'];
                /** @var ConstructionProjectWorker|null $assignment */
                $assignment = $assignments->get($workerId);
                $worker = $assignment?->worker ?? ConstructionWorker::query()->find($workerId);

                if (! $worker) {
                    continue;
                }

                $existingAttendance = ConstructionWorkerAttendance::query()
                    ->where('project_id', $project->id)
                    ->where('worker_id', $worker->id)
                    ->whereDate('attendance_date', $normalizedDate)
                    ->first();

                $status = (string) ($entry['status'] ?? $existingAttendance?->status ?? 'present');
                if (! array_key_exists($status, ConstructionWorkerAttendance::STATUSES)) {
                    $status = 'present';
                }

                $isNonWorking = in_array($status, ['absent', 'permit', 'sick'], true);

                $dayFraction = match ($status) {
                    'present' => 1.0,
                    'half_day' => 0.5,
                    default => 0.0,
                };

                if ($isNonWorking) {
                    $clockIn = null;
                    $clockOut = null;
                    $overtimeHours = 0.0;
                    $deductionAmount = 0;
                    $workMinutes = 0;
                } elseif ($effectiveMode === 'check_in') {
                    $clockIn = ! empty($entry['clock_in']) ? trim((string) $entry['clock_in']) : ($existingAttendance?->clock_in ?? '08:00');
                    $clockOut = $existingAttendance?->clock_out;
                    $overtimeHours = (float) ($existingAttendance?->overtime_hours ?? 0);
                    $deductionAmount = (int) ($existingAttendance?->deduction_amount ?? 0);
                    $workMinutes = $this->calculateWorkMinutes($clockIn, $clockOut);
                } elseif ($effectiveMode === 'check_out') {
                    $clockIn = ! empty($entry['clock_in']) ? trim((string) $entry['clock_in']) : ($existingAttendance?->clock_in ?? '08:00');
                    $clockOut = ! empty($entry['clock_out']) ? trim((string) $entry['clock_out']) : ($existingAttendance?->clock_out ?? '17:00');
                    $overtimeHours = max(0.0, round((float) ($entry['overtime_hours'] ?? $existingAttendance?->overtime_hours ?? 0), 2));
                    $deductionAmount = max(0, (int) round((float) ($entry['deduction_amount'] ?? $existingAttendance?->deduction_amount ?? 0)));
                    $workMinutes = $this->calculateWorkMinutes($clockIn, $clockOut);
                } else {
                    $clockIn = ! empty($entry['clock_in']) ? trim((string) $entry['clock_in']) : null;
                    $clockOut = ! empty($entry['clock_out']) ? trim((string) $entry['clock_out']) : null;
                    $overtimeHours = max(0.0, round((float) ($entry['overtime_hours'] ?? 0), 2));
                    $deductionAmount = max(0, (int) round((float) ($entry['deduction_amount'] ?? 0)));
                    $workMinutes = $this->calculateWorkMinutes($clockIn, $clockOut);
                }

                $dailyRate = $assignment && $assignment->daily_rate > 0
                    ? (int) $assignment->daily_rate
                    : (int) $worker->daily_rate;

                $overtimeRate = $assignment && $assignment->overtime_hourly_rate > 0
                    ? (int) $assignment->overtime_hourly_rate
                    : (int) $worker->overtime_hourly_rate;

                $baseWage = (int) round($dayFraction * $dailyRate);
                $overtimeWage = (int) round($overtimeHours * $overtimeRate);
                $totalWage = max(0, $baseWage + $overtimeWage - $deductionAmount);

                $notes = array_key_exists('notes', $entry)
                    ? (! empty($entry['notes']) ? trim((string) $entry['notes']) : null)
                    : $existingAttendance?->notes;

                $attendancePayload = [
                    'attendance_date' => $normalizedDate,
                    'status' => $status,
                    'clock_in' => $clockIn,
                    'clock_out' => $clockOut,
                    'day_fraction' => $dayFraction,
                    'overtime_hours' => $overtimeHours,
                    'work_minutes' => $workMinutes,
                    'daily_rate_snapshot' => $dailyRate,
                    'overtime_rate_snapshot' => $overtimeRate,
                    'base_wage' => $baseWage,
                    'overtime_wage' => $overtimeWage,
                    'deduction_amount' => $deductionAmount,
                    'total_wage' => $totalWage,
                    'notes' => $notes,
                    'recorded_by' => $userId,
                ];

                if ($existingAttendance) {
                    $existingAttendance->update($attendancePayload);
                } else {
                    ConstructionWorkerAttendance::query()->create([
                        'project_id' => $project->id,
                        'worker_id' => $worker->id,
                        ...$attendancePayload,
                    ]);
                }

                $savedCount++;
            }

            return $savedCount;
        });
    }

    /**
     * Calculate work duration in minutes between two HH:mm strings.
     */
    private function calculateWorkMinutes(?string $clockIn, ?string $clockOut): int
    {
        if (! $clockIn || ! $clockOut) {
            return 0;
        }
        if (preg_match('/^(\d{1,2}):(\d{2})/', $clockIn, $m1) !== 1) {
            return 0;
        }
        if (preg_match('/^(\d{1,2}):(\d{2})/', $clockOut, $m2) !== 1) {
            return 0;
        }

        $start = ((int) $m1[1]) * 60 + ((int) $m1[2]);
        $end = ((int) $m2[1]) * 60 + ((int) $m2[2]);

        return $end > $start ? $end - $start : 0;
    }

    /**
     * Record a kasbon (cash advance) payout to a field worker -> auto-posts 'kasbon' expense.
     *
     * @param  array<string, mixed>  $data
     */
    public function recordWorkerAdvance(Project $project, array $data, ?int $userId = null): ConstructionWorkerAdvance
    {
        return DB::transaction(function () use ($project, $data, $userId): ConstructionWorkerAdvance {
            $worker = ConstructionWorker::query()->findOrFail((int) $data['worker_id']);
            $date = Carbon::parse((string) $data['advance_date']);
            $amount = max(1, (int) $data['amount']);
            $refNo = $this->finance->nextMonthlyRef('construction_worker_advances', 'KSB', $date);

            $tx = $this->finance->recordTransaction([
                'ref_no' => $refNo,
                'account_id' => (int) $data['account_id'],
                'project_id' => $project->id,
                'transaction_date' => $date->format('Y-m-d'),
                'type' => 'expense',
                'category' => 'kasbon',
                'amount' => $amount,
                'description' => "Kasbon Pekerja — {$worker->name}".(! empty($data['notes']) ? ' · '.trim((string) $data['notes']) : ''),
                'source_type' => 'worker_advance',
            ], $userId);

            $advance = ConstructionWorkerAdvance::query()->create([
                'ref_no' => $refNo,
                'project_id' => $project->id,
                'worker_id' => $worker->id,
                'account_id' => (int) $data['account_id'],
                'advance_date' => $date->format('Y-m-d'),
                'amount' => $amount,
                'repaid_amount' => 0,
                'notes' => ! empty($data['notes']) ? trim((string) $data['notes']) : null,
                'transaction_id' => $tx->id,
                'created_by' => $userId,
            ]);

            $tx->update(['source_id' => $advance->id]);

            return $advance->load(['worker', 'account']);
        });
    }

    /**
     * Delete an un-deducted worker advance and reverse its linked kasbon expense transaction.
     */
    public function deleteWorkerAdvance(ConstructionWorkerAdvance $advance): void
    {
        DB::transaction(function () use ($advance): void {
            if ($advance->transaction_id) {
                ConstructionTransaction::query()->where('id', $advance->transaction_id)->delete();
            }
            $advance->delete();
        });
    }

    /**
     * Record a weekly wage payroll batch with automatic FIFO kasbon deduction.
     *
     * Zero double-counting rule:
     * Because kasbon cash already exited the ledger as a 'kasbon' expense when disbursed,
     * only net_paid_total (gross - kasbon_deduction) is posted here as a 'gaji_upah' expense.
     *
     * @param  array<string, mixed>  $data
     */
    public function recordWagePayroll(Project $project, array $data, ?int $userId = null): ConstructionWagePayroll
    {
        return DB::transaction(function () use ($project, $data, $userId): ConstructionWagePayroll {
            $paymentDate = Carbon::parse((string) $data['payment_date']);
            $periodStart = Carbon::parse((string) $data['period_start']);
            $periodEnd = Carbon::parse((string) $data['period_end']);
            $refNo = $this->finance->nextMonthlyRef('construction_wage_payrolls', 'UPH', $paymentDate);

            $assignments = ConstructionProjectWorker::query()
                ->where('project_id', $project->id)
                ->get()
                ->keyBy('worker_id');

            $cycleType = in_array($data['cycle_type'] ?? 'weekly', ['weekly', 'biweekly', 'monthly'], true)
                ? (string) ($data['cycle_type'] ?? 'weekly')
                : 'weekly';

            $payroll = ConstructionWagePayroll::query()->create([
                'ref_no' => $refNo,
                'project_id' => $project->id,
                'period_start' => $periodStart->format('Y-m-d'),
                'period_end' => $periodEnd->format('Y-m-d'),
                'payment_date' => $paymentDate->format('Y-m-d'),
                'cycle_type' => $cycleType,
                'account_id' => (int) $data['account_id'],
                'gross_total' => 0,
                'pph21_total' => 0,
                'other_deduction_total' => 0,
                'kasbon_deduction_total' => 0,
                'net_paid_total' => 0,
                'notes' => ! empty($data['notes']) ? trim((string) $data['notes']) : null,
                'created_by' => $userId,
            ]);

            $grossTotal = 0;
            $pph21Total = 0;
            $otherDeductionTotal = 0;
            $kasbonDeductionTotal = 0;
            $netPaidTotal = 0;

            /** @var list<array<string, mixed>> $itemsInput */
            $itemsInput = $data['items'] ?? [];

            foreach ($itemsInput as $row) {
                $workerId = (int) $row['worker_id'];
                $worker = ConstructionWorker::query()->find($workerId);
                if (! $worker) {
                    continue;
                }

                $assignment = $assignments->get($workerId);
                $roleLabel = $assignment?->role_in_project
                    ?: (ConstructionWorker::ROLE_TYPES[$worker->role_type] ?? ucfirst($worker->role_type));

                $daysWorked = max(0.0, round((float) ($row['days_worked'] ?? 0), 2));
                $overtimeHours = max(0.0, round((float) ($row['overtime_hours'] ?? 0), 2));
                $baseWage = max(0, (int) round((float) ($row['base_wage'] ?? 0)));
                $overtimeWage = max(0, (int) round((float) ($row['overtime_wage'] ?? 0)));
                $bonusAmount = max(0, (int) round((float) ($row['bonus_amount'] ?? 0)));
                $grossWage = $baseWage + $overtimeWage + $bonusAmount;
                $pph21Amount = min($grossWage, max(0, (int) round((float) ($row['pph21_amount'] ?? 0))));
                $otherDeduction = min(max(0, $grossWage - $pph21Amount), max(0, (int) round((float) ($row['other_deduction'] ?? 0))));
                $afterTaxAndOther = max(0, $grossWage - $pph21Amount - $otherDeduction);

                $openAdvances = ConstructionWorkerAdvance::query()
                    ->where('project_id', $project->id)
                    ->where('worker_id', $workerId)
                    ->whereColumn('repaid_amount', '<', 'amount')
                    ->orderBy('advance_date')
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get();

                $workerOpenKasbon = (int) $openAdvances->sum(
                    fn (ConstructionWorkerAdvance $adv): int => $adv->remainingAmount()
                );

                $requestedDeduction = max(0, (int) round((float) ($row['kasbon_deduction'] ?? 0)));
                $kasbonDeduction = min($requestedDeduction, $afterTaxAndOther, $workerOpenKasbon);
                $netWage = max(0, $afterTaxAndOther - $kasbonDeduction);

                $payrollItem = ConstructionWagePayrollItem::query()->create([
                    'payroll_id' => $payroll->id,
                    'worker_id' => $worker->id,
                    'worker_name' => $worker->name,
                    'role_label' => $roleLabel,
                    'days_worked' => $daysWorked,
                    'overtime_hours' => $overtimeHours,
                    'base_wage' => $baseWage,
                    'overtime_wage' => $overtimeWage,
                    'bonus_amount' => $bonusAmount,
                    'gross_wage' => $grossWage,
                    'pph21_amount' => $pph21Amount,
                    'other_deduction' => $otherDeduction,
                    'kasbon_deduction' => $kasbonDeduction,
                    'net_wage' => $netWage,
                    'notes' => ! empty($row['notes']) ? trim((string) $row['notes']) : null,
                ]);

                // FIFO allocation across open worker advances in this project
                $remainingToDeduct = $kasbonDeduction;
                foreach ($openAdvances as $advance) {
                    if ($remainingToDeduct <= 0) {
                        break;
                    }
                    $avail = $advance->remainingAmount();
                    if ($avail <= 0) {
                        continue;
                    }
                    $take = min($avail, $remainingToDeduct);

                    ConstructionAdvanceDeduction::query()->create([
                        'advance_id' => $advance->id,
                        'payroll_item_id' => $payrollItem->id,
                        'amount' => $take,
                    ]);

                    $advance->update([
                        'repaid_amount' => (int) $advance->repaid_amount + $take,
                    ]);

                    $remainingToDeduct -= $take;
                }

                $grossTotal += $grossWage;
                $pph21Total += $pph21Amount;
                $otherDeductionTotal += $otherDeduction;
                $kasbonDeductionTotal += $kasbonDeduction;
                $netPaidTotal += $netWage;
            }

            $transactionId = null;
            if ($netPaidTotal > 0) {
                $periodLabel = $periodStart->format('d/m').'–'.$periodEnd->format('d/m/Y');
                $tx = $this->finance->recordTransaction([
                    'ref_no' => $refNo,
                    'account_id' => (int) $data['account_id'],
                    'project_id' => $project->id,
                    'transaction_date' => $paymentDate->format('Y-m-d'),
                    'type' => 'expense',
                    'category' => 'gaji_upah',
                    'amount' => $netPaidTotal,
                    'description' => "Upah Pekerja Periode {$periodLabel}".($kasbonDeductionTotal > 0 ? ' (potong kasbon Rp '.number_format($kasbonDeductionTotal, 0, ',', '.').')' : ''),
                    'source_type' => 'wage_payroll',
                    'source_id' => $payroll->id,
                ], $userId);
                $transactionId = $tx->id;
            }

            $payroll->update([
                'gross_total' => $grossTotal,
                'pph21_total' => $pph21Total,
                'other_deduction_total' => $otherDeductionTotal,
                'kasbon_deduction_total' => $kasbonDeductionTotal,
                'net_paid_total' => $netPaidTotal,
                'transaction_id' => $transactionId,
            ]);

            return $payroll->load(['items', 'account', 'transaction']);
        });
    }

    /**
     * Update a single worker line item inside a recorded wage payroll and keep totals + ledger synced.
     *
     * @param  array<string, mixed>  $data
     */
    public function updateWagePayrollItem(
        ConstructionWagePayroll $payroll,
        ConstructionWagePayrollItem $item,
        array $data,
    ): ConstructionWagePayrollItem {
        return DB::transaction(function () use ($payroll, $item, $data): ConstructionWagePayrollItem {
            $daysWorked = max(0.0, round((float) ($data['days_worked'] ?? $item->days_worked), 2));
            $overtimeHours = max(0.0, round((float) ($data['overtime_hours'] ?? $item->overtime_hours), 2));
            $baseWage = max(0, (int) round((float) ($data['base_wage'] ?? $item->base_wage)));
            $overtimeWage = max(0, (int) round((float) ($data['overtime_wage'] ?? $item->overtime_wage)));
            $bonusAmount = max(0, (int) round((float) ($data['bonus_amount'] ?? $item->bonus_amount)));
            $grossWage = $baseWage + $overtimeWage + $bonusAmount;
            $pph21Amount = min($grossWage, max(0, (int) round((float) ($data['pph21_amount'] ?? $item->pph21_amount))));
            $otherDeduction = min(max(0, $grossWage - $pph21Amount), max(0, (int) round((float) ($data['other_deduction'] ?? $item->other_deduction))));
            $afterTax = max(0, $grossWage - $pph21Amount - $otherDeduction);
            $kasbon = (int) $item->kasbon_deduction;

            if ($afterTax < $kasbon) {
                throw ValidationException::withMessages([
                    'base_wage' => 'Upah setelah PPh/potongan tidak boleh lebih kecil dari potongan kasbon yang sudah tercatat (Rp '.number_format($kasbon, 0, ',', '.').').',
                ]);
            }

            $netWage = max(0, $afterTax - $kasbon);

            $item->update([
                'days_worked' => $daysWorked,
                'overtime_hours' => $overtimeHours,
                'base_wage' => $baseWage,
                'overtime_wage' => $overtimeWage,
                'bonus_amount' => $bonusAmount,
                'gross_wage' => $grossWage,
                'pph21_amount' => $pph21Amount,
                'other_deduction' => $otherDeduction,
                'net_wage' => $netWage,
                'notes' => array_key_exists('notes', $data)
                    ? (trim((string) ($data['notes'] ?? '')) !== '' ? trim((string) $data['notes']) : null)
                    : $item->notes,
            ]);

            $items = $payroll->items()->get();
            $grossTotal = (int) $items->sum('gross_wage');
            $pph21Total = (int) $items->sum('pph21_amount');
            $otherDeductionTotal = (int) $items->sum('other_deduction');
            $kasbonDeductionTotal = (int) $items->sum('kasbon_deduction');
            $netPaidTotal = (int) $items->sum('net_wage');

            $payroll->update([
                'gross_total' => $grossTotal,
                'pph21_total' => $pph21Total,
                'other_deduction_total' => $otherDeductionTotal,
                'kasbon_deduction_total' => $kasbonDeductionTotal,
                'net_paid_total' => $netPaidTotal,
            ]);

            if ($payroll->transaction_id) {
                ConstructionTransaction::query()
                    ->whereKey($payroll->transaction_id)
                    ->update(['amount' => $netPaidTotal]);
            }

            return $item->fresh() ?? $item;
        });
    }

    /**
     * Delete a wage payroll batch, reverse its ledger expense, and recalculate affected kasbon advances.
     */
    public function deleteWagePayroll(ConstructionWagePayroll $payroll): void
    {
        DB::transaction(function () use ($payroll): void {
            $itemIds = $payroll->items()->pluck('id');
            $affectedAdvanceIds = ConstructionAdvanceDeduction::query()
                ->whereIn('payroll_item_id', $itemIds)
                ->pluck('advance_id')
                ->unique()
                ->values();

            if ($payroll->transaction_id) {
                ConstructionTransaction::query()->where('id', $payroll->transaction_id)->delete();
            }

            $payroll->delete();

            foreach ($affectedAdvanceIds as $advanceId) {
                $advance = ConstructionWorkerAdvance::query()->find($advanceId);
                if (! $advance) {
                    continue;
                }
                $repaid = (int) $advance->deductions()->sum('amount');
                $advance->update(['repaid_amount' => $repaid]);
            }
        });
    }

    /**
     * Build automatic attendance and material purchase snapshot for a project on a specific date.
     *
     * @return array{
     *     attendance: array{
     *         present_count: int,
     *         half_day_count: int,
     *         sick_count: int,
     *         absent_count: int,
     *         permit_count: int,
     *         total_workers_present: int,
     *         total_overtime_hours: float,
     *         total_wage: int,
     *         by_role: list<array{role: string, count: int}>
     *     },
     *     purchases: array{
     *         purchases_count: int,
     *         total_spend: int,
     *         items: list<array{material_name: string, quantity: float, unit: string, supplier_name: string, total_price: int}>
     *     }
     * }
     */
    public function buildDailyReportAutoSnapshot(Project $project, string $date): array
    {
        $normalizedDate = Carbon::parse($date)->format('Y-m-d');

        $assignments = ConstructionProjectWorker::query()
            ->where('project_id', $project->id)
            ->get()
            ->keyBy('worker_id');

        $attendances = ConstructionWorkerAttendance::query()
            ->with('worker:id,name,role_type')
            ->where('project_id', $project->id)
            ->whereDate('attendance_date', $normalizedDate)
            ->get();

        $presentCount = 0;
        $halfDayCount = 0;
        $sickCount = 0;
        $absentCount = 0;
        $permitCount = 0;
        $totalOvertime = 0.0;
        $totalWage = 0;
        /** @var array<string, int> $roleCounts */
        $roleCounts = [];
        /** @var list<array<string, mixed>> $workerRows */
        $workerRows = [];

        foreach ($attendances as $att) {
            match ($att->status) {
                'present' => $presentCount++,
                'half_day' => $halfDayCount++,
                'sick' => $sickCount++,
                'permit' => $permitCount++,
                default => $absentCount++,
            };

            $assignment = $assignments->get($att->worker_id);
            $roleLabel = $assignment?->role_in_project
                ?: (ConstructionWorker::ROLE_TYPES[$att->worker?->role_type ?? 'tukang'] ?? 'Pekerja');

            if (in_array($att->status, ['present', 'half_day'], true)) {
                $roleCounts[$roleLabel] = ($roleCounts[$roleLabel] ?? 0) + 1;
            }

            $workerRows[] = [
                'id' => $att->id,
                'worker_name' => $att->worker?->name ?? 'Pekerja',
                'role' => $roleLabel,
                'status' => $att->status,
                'clock_in' => $att->clock_in,
                'clock_out' => $att->clock_out,
                'overtime_hours' => (float) $att->overtime_hours,
                'total_wage' => (int) $att->total_wage,
            ];

            $totalOvertime += (float) $att->overtime_hours;
            $totalWage += (int) $att->total_wage;
        }

        $byRole = [];
        foreach ($roleCounts as $role => $count) {
            $byRole[] = ['role' => $role, 'count' => $count];
        }

        $purchases = ConstructionPurchase::query()
            ->with(['items', 'debt'])
            ->where('project_id', $project->id)
            ->whereDate('purchase_date', $normalizedDate)
            ->get();

        $purchaseItems = [];
        $invoices = [];
        $totalSpend = 0;

        foreach ($purchases as $purchase) {
            $totalSpend += (int) $purchase->total_amount;
            $invoiceItems = [];
            foreach ($purchase->items as $it) {
                $purchaseItems[] = [
                    'material_name' => $it->material_name,
                    'quantity' => (float) $it->quantity,
                    'unit' => $it->unit,
                    'supplier_name' => $purchase->supplier_name,
                    'total_price' => (int) $it->total_price,
                ];
                $invoiceItems[] = [
                    'material_name' => $it->material_name,
                    'quantity' => (float) $it->quantity,
                    'unit' => $it->unit,
                    'unit_price' => (int) $it->unit_price,
                    'total_price' => (int) $it->total_price,
                ];
            }

            $invoices[] = [
                'id' => $purchase->id,
                'ref_no' => $purchase->ref_no,
                'supplier_name' => $purchase->supplier_name ?: '-',
                'invoice_number' => $purchase->invoice_number ?: '—',
                'payment_type' => $purchase->payment_type,
                'payment_status' => $purchase->paymentStatus(),
                'total_amount' => (int) $purchase->total_amount,
                'receipt_url' => $purchase->receipt_url,
                'items' => $invoiceItems,
            ];
        }

        return [
            'attendance' => [
                'present_count' => $presentCount,
                'half_day_count' => $halfDayCount,
                'sick_count' => $sickCount,
                'absent_count' => $absentCount,
                'permit_count' => $permitCount,
                'total_workers_present' => $presentCount + $halfDayCount,
                'total_overtime_hours' => round($totalOvertime, 2),
                'total_wage' => $totalWage,
                'by_role' => $byRole,
                'workers' => $workerRows,
            ],
            'purchases' => [
                'purchases_count' => $purchases->count(),
                'total_spend' => $totalSpend,
                'items' => $purchaseItems,
                'invoices' => $invoices,
            ],
        ];
    }

    /**
     * Save or update a daily field report (LHP) with Before/After/Progress photos.
     *
     * @param  array<string, mixed>  $data
     * @param  list<UploadedFile>  $uploadedPhotos
     */
    public function saveDailyReport(
        Project $project,
        array $data,
        array $uploadedPhotos = [],
        ?int $userId = null,
    ): ConstructionDailyReport {
        return DB::transaction(function () use ($project, $data, $uploadedPhotos, $userId): ConstructionDailyReport {
            $date = Carbon::parse((string) $data['report_date']);
            $normalizedDate = $date->format('Y-m-d');

            $existing = null;
            if (! empty($data['report_id'])) {
                $existing = ConstructionDailyReport::query()
                    ->where('project_id', $project->id)
                    ->where('id', (int) $data['report_id'])
                    ->first();
            }
            if (! $existing) {
                $existing = ConstructionDailyReport::query()
                    ->where('project_id', $project->id)
                    ->whereDate('report_date', $normalizedDate)
                    ->first();
            }

            /** @var list<array{type: string, url: string, caption: string|null, work_item_index: int|null}> $photos */
            $photos = [];
            $allowedPhotoTypes = ['before', 'after', 'progress'];

            foreach ($data['existing_photos'] ?? [] as $photo) {
                if (! is_array($photo) || empty($photo['url'])) {
                    continue;
                }
                $type = in_array($photo['type'] ?? '', $allowedPhotoTypes, true) ? $photo['type'] : 'progress';
                $workItemIdx = isset($photo['work_item_index']) && $photo['work_item_index'] !== '' && $photo['work_item_index'] !== null
                    ? max(0, (int) $photo['work_item_index'])
                    : null;
                $photos[] = [
                    'type' => $type,
                    'url' => (string) $photo['url'],
                    'caption' => isset($photo['caption']) && trim((string) $photo['caption']) !== ''
                        ? trim((string) $photo['caption'])
                        : null,
                    'work_item_index' => $workItemIdx,
                ];
            }

            $newTypes = $data['new_photo_types'] ?? [];
            $newCaptions = $data['new_photo_captions'] ?? [];
            $newWorkItemIndices = $data['new_photo_work_item_indices'] ?? [];

            foreach ($uploadedPhotos as $idx => $file) {
                if (! $file instanceof UploadedFile) {
                    continue;
                }
                $storedUrl = $this->finance->storeUpload($file, 'lhp');
                if (! $storedUrl) {
                    continue;
                }
                $type = in_array($newTypes[$idx] ?? '', $allowedPhotoTypes, true) ? $newTypes[$idx] : 'progress';
                $caption = isset($newCaptions[$idx]) && trim((string) $newCaptions[$idx]) !== ''
                    ? trim((string) $newCaptions[$idx])
                    : null;
                $workItemIdx = isset($newWorkItemIndices[$idx]) && $newWorkItemIndices[$idx] !== '' && $newWorkItemIndices[$idx] !== null
                    ? max(0, (int) $newWorkItemIndices[$idx])
                    : null;

                $photos[] = [
                    'type' => $type,
                    'url' => $storedUrl,
                    'caption' => $caption,
                    'work_item_index' => $workItemIdx,
                ];
            }

            /** @var list<array{title: string, area: string|null, volume: string|null, status: string, notes: string|null}> $workItems */
            $workItems = [];
            foreach ($data['work_items'] ?? [] as $item) {
                if (! is_array($item) || trim((string) ($item['title'] ?? '')) === '') {
                    continue;
                }
                $workItems[] = [
                    'title' => trim((string) $item['title']),
                    'area' => ! empty($item['area']) ? trim((string) $item['area']) : null,
                    'volume' => ! empty($item['volume']) ? trim((string) $item['volume']) : null,
                    'status' => in_array($item['status'] ?? '', ['proses', 'selesai', 'kendala'], true)
                        ? (string) $item['status']
                        : 'proses',
                    'notes' => ! empty($item['notes']) ? trim((string) $item['notes']) : null,
                ];
            }

            $weatherMorning = array_key_exists((string) ($data['weather_morning'] ?? ''), ConstructionDailyReport::WEATHERS)
                ? (string) $data['weather_morning']
                : 'cerah';
            $weatherAfternoon = array_key_exists((string) ($data['weather_afternoon'] ?? ''), ConstructionDailyReport::WEATHERS)
                ? (string) $data['weather_afternoon']
                : 'cerah';

            $status = in_array($data['status'] ?? 'final', ['draft', 'final'], true)
                ? (string) ($data['status'] ?? 'final')
                : 'final';

            $progressPercent = isset($data['progress_percent']) && $data['progress_percent'] !== '' && $data['progress_percent'] !== null
                ? max(0, min(100, (int) $data['progress_percent']))
                : null;

            $payload = [
                'report_date' => $normalizedDate,
                'weather_morning' => $weatherMorning,
                'weather_afternoon' => $weatherAfternoon,
                'progress_percent' => $progressPercent,
                'status' => $status,
                'work_summary' => trim((string) $data['work_summary']),
                'work_items' => $workItems,
                'issues' => ! empty($data['issues']) ? trim((string) $data['issues']) : null,
                'tomorrow_plan' => ! empty($data['tomorrow_plan']) ? trim((string) $data['tomorrow_plan']) : null,
                'photos' => $photos,
            ];

            if ($existing) {
                $existing->update($payload);
                $report = $existing;
            } else {
                $report = ConstructionDailyReport::query()->create([
                    'ref_no' => $this->finance->nextMonthlyRef('construction_daily_reports', 'LHP', $date),
                    'project_id' => $project->id,
                    ...$payload,
                    'created_by' => $userId,
                ]);
            }

            if (! empty($data['sync_project_progress']) && $progressPercent !== null) {
                $project->update(['progress_percent' => $progressPercent]);
            }

            return $report;
        });
    }
}
