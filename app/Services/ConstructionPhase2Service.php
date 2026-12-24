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

class ConstructionPhase2Service
{
    public function __construct(public ConstructionFinanceService $finance) {}

    /**
     * Save or update a daily attendance batch for workers on a project.
     *
     * @param  list<array<string, mixed>>  $entries
     */
    public function saveDailyAttendanceBatch(Project $project, string $date, array $entries, ?int $userId = null): int
    {
        $normalizedDate = Carbon::parse($date)->format('Y-m-d');

        return DB::transaction(function () use ($project, $normalizedDate, $entries, $userId): int {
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

                $status = (string) ($entry['status'] ?? 'present');
                if (! array_key_exists($status, ConstructionWorkerAttendance::STATUSES)) {
                    $status = 'present';
                }

                $dayFraction = match ($status) {
                    'present' => 1.0,
                    'half_day' => 0.5,
                    default => 0.0,
                };

                $overtimeHours = in_array($status, ['absent', 'permit'], true)
                    ? 0.0
                    : max(0.0, round((float) ($entry['overtime_hours'] ?? 0), 2));

                $dailyRate = $assignment && $assignment->daily_rate > 0
                    ? (int) $assignment->daily_rate
                    : (int) $worker->daily_rate;

                $overtimeRate = $assignment && $assignment->overtime_hourly_rate > 0
                    ? (int) $assignment->overtime_hourly_rate
                    : (int) $worker->overtime_hourly_rate;

                $baseWage = (int) round($dayFraction * $dailyRate);
                $overtimeWage = (int) round($overtimeHours * $overtimeRate);
                $totalWage = $baseWage + $overtimeWage;

                $clockIn = in_array($status, ['absent', 'permit'], true)
                    ? null
                    : (! empty($entry['clock_in']) ? trim((string) $entry['clock_in']) : null);
                $clockOut = in_array($status, ['absent', 'permit'], true)
                    ? null
                    : (! empty($entry['clock_out']) ? trim((string) $entry['clock_out']) : null);

                $existingAttendance = ConstructionWorkerAttendance::query()
                    ->where('project_id', $project->id)
                    ->where('worker_id', $worker->id)
                    ->whereDate('attendance_date', $normalizedDate)
                    ->first();

                $attendancePayload = [
                    'attendance_date' => $normalizedDate,
                    'status' => $status,
                    'clock_in' => $clockIn,
                    'clock_out' => $clockOut,
                    'day_fraction' => $dayFraction,
                    'overtime_hours' => $overtimeHours,
                    'daily_rate_snapshot' => $dailyRate,
                    'overtime_rate_snapshot' => $overtimeRate,
                    'base_wage' => $baseWage,
                    'overtime_wage' => $overtimeWage,
                    'total_wage' => $totalWage,
                    'notes' => ! empty($entry['notes']) ? trim((string) $entry['notes']) : null,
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

            $payroll = ConstructionWagePayroll::query()->create([
                'ref_no' => $refNo,
                'project_id' => $project->id,
                'period_start' => $periodStart->format('Y-m-d'),
                'period_end' => $periodEnd->format('Y-m-d'),
                'payment_date' => $paymentDate->format('Y-m-d'),
                'account_id' => (int) $data['account_id'],
                'gross_total' => 0,
                'kasbon_deduction_total' => 0,
                'net_paid_total' => 0,
                'notes' => ! empty($data['notes']) ? trim((string) $data['notes']) : null,
                'created_by' => $userId,
            ]);

            $grossTotal = 0;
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
                $kasbonDeduction = min($requestedDeduction, $grossWage, $workerOpenKasbon);
                $netWage = max(0, $grossWage - $kasbonDeduction);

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
                'kasbon_deduction_total' => $kasbonDeductionTotal,
                'net_paid_total' => $netPaidTotal,
                'transaction_id' => $transactionId,
            ]);

            return $payroll->load(['items', 'account', 'transaction']);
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
        $absentCount = 0;
        $permitCount = 0;
        $totalOvertime = 0.0;
        $totalWage = 0;
        /** @var array<string, int> $roleCounts */
        $roleCounts = [];

        foreach ($attendances as $att) {
            match ($att->status) {
                'present' => $presentCount++,
                'half_day' => $halfDayCount++,
                'permit' => $permitCount++,
                default => $absentCount++,
            };

            if (in_array($att->status, ['present', 'half_day'], true)) {
                $assignment = $assignments->get($att->worker_id);
                $roleLabel = $assignment?->role_in_project
                    ?: (ConstructionWorker::ROLE_TYPES[$att->worker?->role_type ?? 'tukang'] ?? 'Pekerja');
                $roleCounts[$roleLabel] = ($roleCounts[$roleLabel] ?? 0) + 1;
            }

            $totalOvertime += (float) $att->overtime_hours;
            $totalWage += (int) $att->total_wage;
        }

        $byRole = [];
        foreach ($roleCounts as $role => $count) {
            $byRole[] = ['role' => $role, 'count' => $count];
        }

        $purchases = ConstructionPurchase::query()
            ->with('items')
            ->where('project_id', $project->id)
            ->whereDate('purchase_date', $normalizedDate)
            ->get();

        $purchaseItems = [];
        $totalSpend = 0;

        foreach ($purchases as $purchase) {
            $totalSpend += (int) $purchase->total_amount;
            foreach ($purchase->items as $it) {
                $purchaseItems[] = [
                    'material_name' => $it->material_name,
                    'quantity' => (float) $it->quantity,
                    'unit' => $it->unit,
                    'supplier_name' => $purchase->supplier_name,
                    'total_price' => (int) $it->total_price,
                ];
            }
        }

        return [
            'attendance' => [
                'present_count' => $presentCount,
                'half_day_count' => $halfDayCount,
                'absent_count' => $absentCount,
                'permit_count' => $permitCount,
                'total_workers_present' => $presentCount + $halfDayCount,
                'total_overtime_hours' => round($totalOvertime, 2),
                'total_wage' => $totalWage,
                'by_role' => $byRole,
            ],
            'purchases' => [
                'purchases_count' => $purchases->count(),
                'total_spend' => $totalSpend,
                'items' => $purchaseItems,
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

            /** @var list<array{type: string, url: string, caption: string|null}> $photos */
            $photos = [];
            $allowedPhotoTypes = ['before', 'after', 'progress'];

            foreach ($data['existing_photos'] ?? [] as $photo) {
                if (! is_array($photo) || empty($photo['url'])) {
                    continue;
                }
                $type = in_array($photo['type'] ?? '', $allowedPhotoTypes, true) ? $photo['type'] : 'progress';
                $photos[] = [
                    'type' => $type,
                    'url' => (string) $photo['url'],
                    'caption' => isset($photo['caption']) && trim((string) $photo['caption']) !== ''
                        ? trim((string) $photo['caption'])
                        : null,
                ];
            }

            $newTypes = $data['new_photo_types'] ?? [];
            $newCaptions = $data['new_photo_captions'] ?? [];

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

                $photos[] = [
                    'type' => $type,
                    'url' => $storedUrl,
                    'caption' => $caption,
                ];
            }

            /** @var list<array{title: string, area: string|null, volume: string|null, status: string}> $workItems */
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
                ];
            }

            $weatherMorning = array_key_exists((string) ($data['weather_morning'] ?? ''), ConstructionDailyReport::WEATHERS)
                ? (string) $data['weather_morning']
                : 'cerah';
            $weatherAfternoon = array_key_exists((string) ($data['weather_afternoon'] ?? ''), ConstructionDailyReport::WEATHERS)
                ? (string) $data['weather_afternoon']
                : 'cerah';

            $progressPercent = isset($data['progress_percent']) && $data['progress_percent'] !== '' && $data['progress_percent'] !== null
                ? max(0, min(100, (int) $data['progress_percent']))
                : null;

            $payload = [
                'report_date' => $normalizedDate,
                'weather_morning' => $weatherMorning,
                'weather_afternoon' => $weatherAfternoon,
                'progress_percent' => $progressPercent,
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
