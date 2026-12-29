<?php

namespace App\Services;

use App\Models\ConstructionAccount;
use App\Models\ConstructionClientPayment;
use App\Models\ConstructionClientTerm;
use App\Models\ConstructionDebt;
use App\Models\ConstructionMaterial;
use App\Models\ConstructionProjectMaterialImport;
use App\Models\ConstructionProjectWorker;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionSubcontract;
use App\Models\ConstructionSupplier;
use App\Models\ConstructionWagePayroll;
use App\Models\ConstructionWorker;
use App\Models\Project;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class HolsiteCsvImportService
{
    public function __construct(
        public ConstructionFinanceService $finance,
        public ConstructionPhase2Service $phase2,
        public ConstructionPhase3Service $phase3,
    ) {}

    /**
     * Parse a CSV file path into an array of associative rows with normalized lowercase keys.
     *
     * @return list<array<string, string>>
     */
    public function parseCsvFile(string $path): array
    {
        if (! is_file($path) || ! is_readable($path)) {
            return [];
        }

        $content = file_get_contents($path);
        if ($content === false) {
            return [];
        }

        return $this->parseCsvString($content);
    }

    /**
     * Parse a UTF-8 CSV string (stripping BOM if present) into normalized associative rows.
     *
     * @return list<array<string, string>>
     */
    public function parseCsvString(string $content): array
    {
        $content = preg_replace('/^\xEF\xBB\xBF/', '', $content) ?? $content;
        $content = str_replace(["\r\n", "\r"], "\n", $content);
        $lines = explode("\n", $content);

        $headers = null;
        $delimiter = ',';
        $rows = [];

        foreach ($lines as $line) {
            if (trim($line) === '') {
                continue;
            }

            if ($headers === null) {
                $delimiter = substr_count($line, ';') > substr_count($line, ',') ? ';' : ',';
            }

            $cols = str_getcsv($line, $delimiter);
            if ($headers === null) {
                $headers = array_map(
                    fn (?string $h): string => $this->normalizeHeader((string) $h),
                    $cols
                );

                continue;
            }

            $row = [];
            foreach ($headers as $idx => $key) {
                if ($key === '') {
                    continue;
                }
                $row[$key] = trim((string) ($cols[$idx] ?? ''));
            }

            if ($row !== []) {
                $rows[] = $row;
            }
        }

        return $rows;
    }

    /**
     * Import any combination of Holsite CSV exports into a target RIM Konstruksi project.
     *
     * @param  array{
     *     pembayaran?: string|null,
     *     pembelian?: string|null,
     *     absensi?: string|null,
     *     payroll?: string|null,
     *     subkontraktor?: string|null,
     *     material?: string|null,
     * }  $files
     * @param  array{
     *     default_account_id?: int|null,
     *     estimated_budget?: int|null,
     *     retention_percent?: float|null,
     *     terms?: list<array{name: string, percentage?: float|int, amount: int, target_date?: string|null, notes?: string|null}>,
     * }  $options
     * @return array{
     *     project_id: int,
     *     project_name: string,
     *     accounts_created: int,
     *     suppliers_created: int,
     *     workers_created: int,
     *     materials_upserted: int,
     *     terms_synced: int,
     *     payments_imported: int,
     *     payments_skipped: int,
     *     purchases_imported: int,
     *     purchases_skipped: int,
     *     attendances_saved: int,
     *     payrolls_imported: int,
     *     payrolls_skipped: int,
     *     subcontracts_imported: int,
     *     subcontracts_skipped: int,
     *     warnings: list<string>,
     * }
     */
    public function importForProject(
        Project $project,
        array $files,
        array $options = [],
        ?int $userId = null,
    ): array {
        return DB::transaction(function () use ($project, $files, $options, $userId): array {
            $summary = [
                'project_id' => $project->id,
                'project_name' => $project->name,
                'accounts_created' => 0,
                'suppliers_created' => 0,
                'workers_created' => 0,
                'materials_upserted' => 0,
                'terms_synced' => 0,
                'payments_imported' => 0,
                'payments_skipped' => 0,
                'purchases_imported' => 0,
                'purchases_skipped' => 0,
                'attendances_saved' => 0,
                'payrolls_imported' => 0,
                'payrolls_skipped' => 0,
                'subcontracts_imported' => 0,
                'subcontracts_skipped' => 0,
                'warnings' => [],
            ];

            $defaultAccount = $this->resolveDefaultAccount(
                isset($options['default_account_id']) ? (int) $options['default_account_id'] : null,
                $summary,
            );

            $this->applyContractOptions($project, $options, $summary);

            if (! empty($files['material'])) {
                $recap = $this->importProjectMaterialRecap($project, $files['material']);
                $summary['materials_upserted'] += $recap['materials_upserted'];
            }

            if (! empty($files['pembayaran'])) {
                $this->importPayments(
                    $project,
                    $this->parseCsvFile($files['pembayaran']),
                    $defaultAccount,
                    $summary,
                    $userId,
                );
            }

            if (! empty($files['pembelian'])) {
                $this->importPurchases(
                    $project,
                    $this->parseCsvFile($files['pembelian']),
                    $defaultAccount,
                    $summary,
                    $userId,
                );
            }

            if (! empty($files['absensi'])) {
                $this->importAttendances(
                    $project,
                    $this->parseCsvFile($files['absensi']),
                    $summary,
                    $userId,
                );
            }

            if (! empty($files['payroll'])) {
                $this->importPayrolls(
                    $project,
                    $this->parseCsvFile($files['payroll']),
                    $defaultAccount,
                    $summary,
                    $userId,
                );
            }

            if (! empty($files['subkontraktor'])) {
                $this->importSubcontracts(
                    $project,
                    $this->parseCsvFile($files['subkontraktor']),
                    $defaultAccount,
                    $summary,
                    $userId,
                );
            }

            return $summary;
        });
    }

    /**
     * @param  array<string, mixed>  $options
     * @param  array<string, mixed>  $summary
     */
    private function applyContractOptions(Project $project, array $options, array &$summary): void
    {
        $updates = [];

        if (isset($options['estimated_budget']) && (int) $options['estimated_budget'] > 0) {
            $updates['estimated_budget'] = (int) $options['estimated_budget'];
        }

        if (array_key_exists('retention_percent', $options) && $options['retention_percent'] !== null && $options['retention_percent'] !== '') {
            $updates['retention_percent'] = max(0.0, min(50.0, (float) $options['retention_percent']));
        }

        if ($updates !== []) {
            $project->update($updates);
        }

        if (! empty($options['terms']) && is_array($options['terms'])) {
            $existingTerms = ConstructionClientTerm::query()
                ->where('project_id', $project->id)
                ->get();

            foreach ($options['terms'] as $idx => $termRow) {
                $name = trim((string) ($termRow['name'] ?? ''));
                $amount = (int) ($termRow['amount'] ?? 0);
                if ($name === '' || $amount <= 0) {
                    continue;
                }

                $match = $existingTerms->first(
                    fn (ConstructionClientTerm $t): bool => mb_strtolower(trim($t->name)) === mb_strtolower($name)
                );

                $payload = [
                    'name' => $name,
                    'percentage' => (float) ($termRow['percentage'] ?? 0),
                    'amount' => $amount,
                    'target_date' => ! empty($termRow['target_date']) ? $this->parseDate($termRow['target_date'])?->format('Y-m-d') : null,
                    'notes' => ! empty($termRow['notes']) ? trim((string) $termRow['notes']) : null,
                    'sort_order' => $idx + 1,
                ];

                if ($match) {
                    $match->update($payload);
                } else {
                    $created = ConstructionClientTerm::query()->create([
                        'project_id' => $project->id,
                        ...$payload,
                    ]);
                    $existingTerms->push($created);
                }

                $summary['terms_synced']++;
            }
        }
    }

    /**
     * @param  list<array<string, string>>  $rows
     * @param  array<string, mixed>  $summary
     */
    private function importPayments(
        Project $project,
        array $rows,
        ConstructionAccount $defaultAccount,
        array &$summary,
        ?int $userId,
    ): void {
        $validRows = [];
        $totalsByMilestone = [];

        foreach ($rows as $row) {
            $dateStr = $row['tanggal'] ?? '';
            if ($this->isTotalOrEmptyRow($dateStr)) {
                continue;
            }

            $date = $this->parseDate($dateStr);
            $amount = $this->parseAmount($row['jumlah'] ?? '0');
            if (! $date || $amount <= 0) {
                continue;
            }

            $milestone = trim((string) ($row['milestone'] ?? ''));
            if ($milestone === '') {
                $milestone = 'Termin Klien';
            }

            $validRows[] = [
                'date' => $date,
                'milestone' => $milestone,
                'amount' => $amount,
                'method' => trim((string) ($row['metode'] ?? '')),
                'reference' => trim((string) ($row['referensi'] ?? '')),
                'category' => trim((string) ($row['kategori'] ?? '')),
            ];

            $key = mb_strtolower($milestone);
            $totalsByMilestone[$key] = ($totalsByMilestone[$key] ?? 0) + $amount;
        }

        $occurrenceMap = [];

        foreach ($validRows as $item) {
            $term = $this->findOrCreateClientTerm(
                $project,
                $item['milestone'],
                $totalsByMilestone[mb_strtolower($item['milestone'])] ?? $item['amount'],
            );

            $account = $item['method'] !== ''
                ? $this->findOrCreateAccount($item['method'], $summary)
                : $defaultAccount;

            $dateFormatted = $item['date']->format('Y-m-d');
            $sig = "{$term->id}|{$dateFormatted}|{$item['amount']}";
            $occurrenceMap[$sig] = ($occurrenceMap[$sig] ?? 0) + 1;
            $marker = "[Holsite:#{$occurrenceMap[$sig]}]";

            $exists = ConstructionClientPayment::query()
                ->where('project_id', $project->id)
                ->where('term_id', $term->id)
                ->whereDate('payment_date', $dateFormatted)
                ->where('amount', $item['amount'])
                ->where('notes', 'like', "%{$marker}%")
                ->exists();

            if ($exists) {
                $summary['payments_skipped']++;

                continue;
            }

            $notes = trim(($item['category'] !== '' ? "{$item['category']} · " : '')."Impor Holsite {$marker}");

            $this->finance->recordClientPayment([
                'term_id' => $term->id,
                'account_id' => $account->id,
                'payment_date' => $dateFormatted,
                'amount' => $item['amount'],
                'reference_number' => $item['reference'] !== '' ? $item['reference'] : null,
                'notes' => $notes,
            ], $userId);

            $summary['payments_imported']++;
        }
    }

    /**
     * @param  list<array<string, string>>  $rows
     * @param  array<string, mixed>  $summary
     */
    private function importPurchases(
        Project $project,
        array $rows,
        ConstructionAccount $defaultAccount,
        array &$summary,
        ?int $userId,
    ): void {
        $occurrenceMap = [];

        foreach ($rows as $row) {
            $dateStr = $row['tanggal'] ?? '';
            if ($this->isTotalOrEmptyRow($dateStr)) {
                continue;
            }

            $date = $this->parseDate($dateStr);
            $total = $this->parseAmount($row['total'] ?? '0');
            if (! $date || $total <= 0) {
                continue;
            }

            $supplierName = trim((string) ($row['supplier'] ?? ''));
            if ($supplierName === '') {
                $supplierName = 'Supplier Umum';
            }

            $discount = $this->parseAmount($row['diskon'] ?? '0');
            $unitPrice = $total + $discount;

            $remaining = $this->parseAmount($row['sisa'] ?? '0');
            $statusRaw = mb_strtolower(trim((string) ($row['status'] ?? 'paid')));
            $isCredit = $remaining > 0 || ($statusRaw !== '' && ! in_array($statusRaw, ['paid', 'lunas'], true));

            $dateFormatted = $date->format('Y-m-d');
            $sig = mb_strtolower("{$dateFormatted}|{$supplierName}|{$total}");
            $occurrenceMap[$sig] = ($occurrenceMap[$sig] ?? 0) + 1;
            $marker = "[Holsite:#{$occurrenceMap[$sig]}]";

            $exists = ConstructionPurchase::query()
                ->where('project_id', $project->id)
                ->whereDate('purchase_date', $dateFormatted)
                ->where('supplier_name', $supplierName)
                ->where('total_amount', $total)
                ->where('notes', 'like', "%{$marker}%")
                ->exists();

            if ($exists) {
                $summary['purchases_skipped']++;

                continue;
            }

            $supplier = $this->findOrCreateSupplier($supplierName, 'material', $summary);
            $method = trim((string) ($row['metode'] ?? ''));
            $account = $method !== ''
                ? $this->findOrCreateAccount($method, $summary)
                : $defaultAccount;

            $invoiceNumber = trim((string) ($row['no invoice'] ?? ''));

            $this->finance->recordPurchase([
                'project_id' => $project->id,
                'supplier_id' => $supplier->id,
                'supplier_name' => $supplier->name,
                'account_id' => $isCredit ? null : $account->id,
                'purchase_date' => $dateFormatted,
                'invoice_number' => $invoiceNumber !== '' ? $invoiceNumber : null,
                'payment_type' => $isCredit ? 'credit' : 'cash',
                'due_date' => $isCredit ? $date->copy()->addDays(14)->format('Y-m-d') : null,
                'discount_type' => 'fixed',
                'discount_value' => $discount,
                'notes' => "Impor Holsite {$marker}",
                'items' => [[
                    'material_name' => "Belanja {$supplier->name}",
                    'category' => 'Material',
                    'quantity' => 1,
                    'unit' => 'Nota',
                    'unit_price' => $unitPrice,
                    'discount_amount' => 0,
                ]],
            ], $userId);

            $summary['purchases_imported']++;
        }
    }

    /**
     * @param  list<array<string, string>>  $rows
     * @param  array<string, mixed>  $summary
     */
    private function importAttendances(
        Project $project,
        array $rows,
        array &$summary,
        ?int $userId,
    ): void {
        $workerMaxRate = [];
        $workerRoles = [];

        foreach ($rows as $row) {
            $dateStr = $row['tanggal'] ?? '';
            $workerName = trim((string) ($row['pekerja'] ?? ''));
            if ($this->isTotalOrEmptyRow($dateStr) || $workerName === '') {
                continue;
            }

            $key = mb_strtolower($workerName);
            $wage = $this->parseAmount($row['gaji hari ini'] ?? '0');
            if ($wage > ($workerMaxRate[$key] ?? 0)) {
                $workerMaxRate[$key] = $wage;
            }
            if (! isset($workerRoles[$key])) {
                $workerRoles[$key] = trim((string) ($row['jabatan'] ?? 'Tukang'));
            }
        }

        $workerModels = [];
        foreach ($workerMaxRate as $key => $maxRate) {
            $displayName = '';
            foreach ($rows as $r) {
                if (mb_strtolower(trim((string) ($r['pekerja'] ?? ''))) === $key) {
                    $displayName = trim((string) $r['pekerja']);

                    break;
                }
            }
            $worker = $this->findOrCreateWorker(
                $displayName,
                $workerRoles[$key] ?? 'Tukang',
                $maxRate,
                null,
                $summary,
            );
            $this->ensureProjectWorker($project, $worker, $workerRoles[$key] ?? 'Tukang', $maxRate);
            $workerModels[$key] = $worker;
        }

        $groupedByDate = [];
        foreach ($rows as $row) {
            $dateStr = $row['tanggal'] ?? '';
            $workerName = trim((string) ($row['pekerja'] ?? ''));
            if ($this->isTotalOrEmptyRow($dateStr) || $workerName === '') {
                continue;
            }

            $date = $this->parseDate($dateStr);
            if (! $date) {
                continue;
            }

            $key = mb_strtolower($workerName);
            $worker = $workerModels[$key] ?? null;
            if (! $worker) {
                continue;
            }

            $statusRaw = mb_strtolower(trim((string) ($row['status'] ?? 'hadir')));
            $wage = $this->parseAmount($row['gaji hari ini'] ?? '0');
            $fullRate = $workerMaxRate[$key] ?? 0;

            $status = match (true) {
                str_contains($statusRaw, 'izin') => 'permit',
                str_contains($statusRaw, 'sakit') => 'sick',
                str_contains($statusRaw, 'alpa') || str_contains($statusRaw, 'alpha') || str_contains($statusRaw, 'absen') => 'absent',
                $wage > 0 && $fullRate > 0 && $wage < (int) round($fullRate * 0.75) => 'half_day',
                default => 'present',
            };

            $dateIso = $date->format('Y-m-d');
            $groupedByDate[$dateIso][] = [
                'worker_id' => $worker->id,
                'status' => $status,
                'clock_in' => ($row['masuk'] ?? '') !== '' ? $row['masuk'] : null,
                'clock_out' => ($row['keluar'] ?? '') !== '' ? $row['keluar'] : null,
                'overtime_hours' => $this->parseFloat($row['lembur jam'] ?? ($row['lembur'] ?? '0')),
                'deduction_amount' => 0,
                'notes' => 'Impor Holsite',
            ];
        }

        foreach ($groupedByDate as $dateIso => $entries) {
            $summary['attendances_saved'] += $this->phase2->saveDailyAttendanceBatch(
                $project,
                $dateIso,
                $entries,
                $userId,
                'full',
            );
        }
    }

    /**
     * @param  list<array<string, string>>  $rows
     * @param  array<string, mixed>  $summary
     */
    private function importPayrolls(
        Project $project,
        array $rows,
        ConstructionAccount $defaultAccount,
        array &$summary,
        ?int $userId,
    ): void {
        $payrollAccount = ConstructionAccount::query()
            ->whereRaw('LOWER(name) = ?', ['annisa intan kencana'])
            ->first() ?? $defaultAccount;

        $batches = [];

        foreach ($rows as $row) {
            $periodEndStr = $row['periode akhir'] ?? '';
            $workerName = trim((string) ($row['pekerja'] ?? ''));
            if ($this->isTotalOrEmptyRow($periodEndStr) || $workerName === '') {
                continue;
            }

            $periodEnd = $this->parseDate($periodEndStr);
            if (! $periodEnd) {
                continue;
            }

            $paidDateStr = trim((string) ($row['dibayar'] ?? ''));
            $paymentDate = $paidDateStr !== '' ? ($this->parseDate($paidDateStr) ?? $periodEnd) : $periodEnd;

            $gross = $this->parseAmount($row['gaji bruto'] ?? '0');
            $kasbonDed = $this->parseAmount($row['potongan kasbon'] ?? '0');
            if ($gross <= 0) {
                continue;
            }

            $roleLabel = trim((string) ($row['jabatan'] ?? 'Tukang'));
            $ptkp = trim((string) ($row['ptkp'] ?? ''));
            $worker = $this->findOrCreateWorker($workerName, $roleLabel, 0, $ptkp !== '' ? $ptkp : null, $summary);
            $this->ensureProjectWorker($project, $worker, $roleLabel, (int) $worker->daily_rate);

            $tipeRaw = mb_strtolower(trim((string) ($row['tipe'] ?? 'mingguan')));
            $cycleType = match (true) {
                str_contains($tipeRaw, 'bulan') => 'monthly',
                str_contains($tipeRaw, '2') || str_contains($tipeRaw, 'dua') => 'biweekly',
                default => 'weekly',
            };

            $batchKey = $periodEnd->format('Y-m-d').'|'.$paymentDate->format('Y-m-d');
            if (! isset($batches[$batchKey])) {
                $periodStart = match ($cycleType) {
                    'monthly' => $periodEnd->copy()->startOfMonth(),
                    'biweekly' => $periodEnd->copy()->subDays(13),
                    default => $periodEnd->copy()->subDays(6),
                };

                $batches[$batchKey] = [
                    'period_start' => $periodStart->format('Y-m-d'),
                    'period_end' => $periodEnd->format('Y-m-d'),
                    'payment_date' => $paymentDate->format('Y-m-d'),
                    'cycle_type' => $cycleType,
                    'gross_sum' => 0,
                    'items' => [],
                ];
            }

            $dailyRate = max(1, (int) $worker->daily_rate);
            $daysWorked = $worker->daily_rate > 0 ? round($gross / $dailyRate, 2) : 0.0;

            $batches[$batchKey]['gross_sum'] += $gross;
            $batches[$batchKey]['items'][] = [
                'worker_id' => $worker->id,
                'days_worked' => $daysWorked,
                'overtime_hours' => 0,
                'base_wage' => $gross,
                'overtime_wage' => 0,
                'bonus_amount' => 0,
                'pph21_amount' => 0,
                'other_deduction' => 0,
                'kasbon_deduction' => $kasbonDed,
                'notes' => 'Impor Holsite',
            ];
        }

        foreach ($batches as $batch) {
            $exists = ConstructionWagePayroll::query()
                ->where('project_id', $project->id)
                ->whereDate('period_end', $batch['period_end'])
                ->whereDate('payment_date', $batch['payment_date'])
                ->where('gross_total', $batch['gross_sum'])
                ->exists();

            if ($exists) {
                $summary['payrolls_skipped']++;

                continue;
            }

            $this->phase2->recordWagePayroll($project, [
                'period_start' => $batch['period_start'],
                'period_end' => $batch['period_end'],
                'payment_date' => $batch['payment_date'],
                'cycle_type' => $batch['cycle_type'],
                'account_id' => $payrollAccount->id,
                'notes' => 'Impor Holsite [Holsite]',
                'items' => $batch['items'],
            ], $userId);

            $summary['payrolls_imported']++;
        }
    }

    /**
     * @param  list<array<string, string>>  $rows
     * @param  array<string, mixed>  $summary
     */
    private function importSubcontracts(
        Project $project,
        array $rows,
        ConstructionAccount $defaultAccount,
        array &$summary,
        ?int $userId,
    ): void {
        foreach ($rows as $row) {
            $vendorName = trim((string) ($row['subkontraktor'] ?? ''));
            if ($this->isTotalOrEmptyRow($vendorName)) {
                continue;
            }

            $scopeTitle = trim((string) ($row['lingkup pekerjaan'] ?? 'Pekerjaan Subkontraktor'));
            $contractValue = $this->parseAmount($row['nilai kontrak'] ?? '0');
            if ($contractValue <= 0) {
                continue;
            }

            $exists = ConstructionSubcontract::query()
                ->where('project_id', $project->id)
                ->where('vendor_name', $vendorName)
                ->where('scope_title', $scopeTitle)
                ->where('contract_value', $contractValue)
                ->exists();

            if ($exists) {
                $summary['subcontracts_skipped']++;

                continue;
            }

            $startDate = $this->parseDate($row['mulai'] ?? '') ?? Carbon::today();
            $endDate = $this->parseDate($row['selesai'] ?? '');
            $paidTotal = $this->parseAmount($row['terbayar s d akhir periode'] ?? ($row['terbayar periode'] ?? '0'));
            $remainingDebt = $this->parseAmount($row['sisa hutang'] ?? '0');
            $retentionPct = $this->parseFloat($row['retensi'] ?? '0');
            $progressPct = (int) round($this->parseFloat($row['progress'] ?? '0'));
            $statusRaw = mb_strtolower(trim((string) ($row['status'] ?? 'aktif')));
            $status = str_contains($statusRaw, 'selesai') ? 'completed' : 'active';

            $supplier = $this->findOrCreateSupplier($vendorName, 'subkon', $summary);

            $subcontract = $this->phase3->createSubcontract($project, [
                'supplier_id' => $supplier->id,
                'vendor_name' => $supplier->name,
                'contract_type' => 'borongan',
                'scope_title' => $scopeTitle,
                'scope_notes' => 'Impor Holsite',
                'contract_value' => $contractValue,
                'retention_percent' => $retentionPct,
                'start_date' => $startDate->format('Y-m-d'),
                'end_date' => $endDate?->format('Y-m-d'),
                'terms' => [[
                    'name' => 'Termin Subkon',
                    'percentage' => 100,
                    'amount' => $contractValue,
                    'required_progress_percent' => 0,
                    'target_date' => $endDate?->format('Y-m-d'),
                    'notes' => 'Impor Holsite',
                ]],
            ], $userId);

            $subcontract->update([
                'progress_percent' => max(0, min(100, $progressPct)),
                'status' => $status,
            ]);

            $firstTerm = $subcontract->terms->first();
            if ($firstTerm && $paidTotal > 0) {
                $this->phase3->recordSubcontractPayment($subcontract, [
                    'term_id' => $firstTerm->id,
                    'account_id' => $defaultAccount->id,
                    'payment_date' => $startDate->format('Y-m-d'),
                    'amount' => min($contractValue, $paidTotal),
                    'notes' => 'Akumulasi terbayar dari Holsite [Holsite]',
                ], $userId);
            }

            if ($remainingDebt > 0) {
                $debtExists = ConstructionDebt::query()
                    ->where('project_id', $project->id)
                    ->where('source_type', 'subcontract')
                    ->where('source_id', $subcontract->id)
                    ->exists();

                if (! $debtExists) {
                    ConstructionDebt::query()->create([
                        'ref_no' => $this->finance->nextMonthlyRef('construction_debts', 'HUT', $startDate),
                        'project_id' => $project->id,
                        'direction' => 'payable',
                        'category' => 'subkon',
                        'supplier_id' => $supplier->id,
                        'counterparty_name' => $supplier->name,
                        'reference_number' => $subcontract->ref_no,
                        'transaction_date' => $startDate->format('Y-m-d'),
                        'due_date' => $endDate?->format('Y-m-d'),
                        'total_amount' => $contractValue,
                        'paid_amount' => min($contractValue, $paidTotal),
                        'notes' => "Subkon {$supplier->name} - {$scopeTitle} [Holsite]",
                        'source_type' => 'subcontract',
                        'source_id' => $subcontract->id,
                        'created_by' => $userId,
                    ]);
                }
            }

            $summary['subcontracts_imported']++;
        }
    }

    /**
     * Import a Holsite Material Proyek CSV recap into a project's dedicated import table
     * without altering existing purchases, transactions, or cash balances.
     *
     * @return array{imported: int, materials_upserted: int, total_value: int, total_volume: float}
     */
    public function importProjectMaterialRecap(Project $project, string $csvPath): array
    {
        $rows = $this->parseCsvFile($csvPath);

        return DB::transaction(function () use ($project, $rows): array {
            $parsedItems = [];
            $totalValueSum = 0;
            $totalVolumeSum = 0.0;
            $materialsUpserted = 0;

            foreach ($rows as $row) {
                $name = trim((string) (
                    $row['material']
                    ?? $row['material item']
                    ?? $row['nama material']
                    ?? $row['nama']
                    ?? $row['item']
                    ?? ''
                ));
                if ($this->isTotalOrEmptyRow($name)) {
                    continue;
                }

                $rawCode = trim((string) (
                    $row['kode']
                    ?? $row['code']
                    ?? $row['kode item']
                    ?? $row['kode material']
                    ?? ''
                ));
                if ($rawCode !== '' && strtoupper($rawCode) === 'TOTAL') {
                    continue;
                }

                $category = trim((string) ($row['kategori'] ?? $row['category'] ?? 'Lainnya'));
                if ($category === '') {
                    $category = 'Lainnya';
                }

                $volumeRaw = trim((string) (
                    $row['volume']
                    ?? $row['total volume']
                    ?? $row['qty']
                    ?? $row['jumlah']
                    ?? '0'
                ));
                $unit = trim((string) ($row['satuan'] ?? $row['unit'] ?? ''));

                if ($unit === '' && preg_match('/^([\d.,\-]+)\s+(.+)$/u', $volumeRaw, $m)) {
                    $volumeRaw = $m[1];
                    $unit = trim($m[2]);
                }
                if ($unit === '') {
                    $unit = 'Pcs';
                }

                $qty = $this->parseQuantity($volumeRaw);
                $parsedAvg = $this->parseAmount((string) (
                    $row['harga rata rata']
                    ?? $row['harga']
                    ?? $row['harga satuan']
                    ?? $row['avg price']
                    ?? '0'
                ));
                $parsedTotal = $this->parseAmount((string) (
                    $row['total nilai']
                    ?? $row['total']
                    ?? $row['subtotal']
                    ?? $row['nilai']
                    ?? '0'
                ));

                $totalValue = $parsedTotal > 0 ? $parsedTotal : (int) round($qty * $parsedAvg);
                $avgPrice = $parsedAvg > 0 ? $parsedAvg : ($qty > 0 ? (int) round($totalValue / $qty) : 0);

                $purchaseDate = $this->parseDate((string) (
                    $row['tanggal pembelian']
                    ?? $row['tgl beli']
                    ?? $row['tanggal']
                    ?? $row['date']
                    ?? ''
                ));

                $parsedItems[] = [
                    'code' => $rawCode,
                    'name' => $name,
                    'category' => $category,
                    'unit' => $unit,
                    'quantity' => $qty,
                    'avg_unit_price' => $avgPrice,
                    'total_value' => $totalValue,
                    'purchase_date' => $purchaseDate?->format('Y-m-d'),
                ];
            }

            if ($parsedItems === []) {
                return [
                    'imported' => 0,
                    'materials_upserted' => 0,
                    'total_value' => 0,
                    'total_volume' => 0.0,
                ];
            }

            ConstructionProjectMaterialImport::query()
                ->where('project_id', $project->id)
                ->where('source', 'holsite_csv')
                ->delete();

            foreach ($parsedItems as $item) {
                $existing = null;
                if ($item['code'] !== '' && strtoupper($item['code']) !== 'CUSTOM') {
                    $existing = ConstructionMaterial::query()
                        ->whereRaw('LOWER(code) = ?', [mb_strtolower($item['code'])])
                        ->first();
                }
                if (! $existing) {
                    $existing = ConstructionMaterial::query()
                        ->whereRaw('LOWER(name) = ?', [mb_strtolower($item['name'])])
                        ->first();
                }

                if ($existing) {
                    $existing->update([
                        'category' => $item['category'] !== '' ? $item['category'] : $existing->category,
                        'unit' => $item['unit'] !== '' ? $item['unit'] : $existing->unit,
                        'default_price' => $item['avg_unit_price'] > 0 ? $item['avg_unit_price'] : $existing->default_price,
                    ]);
                    $material = $existing;
                } else {
                    $code = $item['code'] !== '' && strtoupper($item['code']) !== 'CUSTOM'
                        ? $item['code']
                        : $this->finance->nextCode('construction_materials', 'code', 'ITM', 3);

                    $material = ConstructionMaterial::query()->create([
                        'code' => $code,
                        'name' => $item['name'],
                        'category' => $item['category'],
                        'unit' => $item['unit'],
                        'default_price' => $item['avg_unit_price'],
                        'is_active' => true,
                        'notes' => 'Impor Holsite',
                    ]);
                }

                $materialsUpserted++;

                ConstructionProjectMaterialImport::query()->create([
                    'project_id' => $project->id,
                    'material_id' => $material->id,
                    'code' => $item['code'] !== '' ? $item['code'] : $material->code,
                    'name' => $item['name'],
                    'category' => $item['category'],
                    'unit' => $item['unit'],
                    'quantity' => $item['quantity'],
                    'avg_unit_price' => $item['avg_unit_price'],
                    'total_value' => $item['total_value'],
                    'purchase_date' => $item['purchase_date'],
                    'source' => 'holsite_csv',
                ]);

                $totalValueSum += $item['total_value'];
                $totalVolumeSum += $item['quantity'];
            }

            return [
                'imported' => count($parsedItems),
                'materials_upserted' => $materialsUpserted,
                'total_value' => $totalValueSum,
                'total_volume' => round($totalVolumeSum, 2),
            ];
        });
    }

    /**
     * @param  list<array<string, string>>  $rows
     * @param  array<string, mixed>  $summary
     */
    private function importMaterials(array $rows, array &$summary): void
    {
        foreach ($rows as $row) {
            $name = trim((string) ($row['material item'] ?? $row['nama material'] ?? $row['material'] ?? ''));
            if ($this->isTotalOrEmptyRow($name)) {
                continue;
            }

            $category = trim((string) ($row['kategori'] ?? 'Material'));
            $unit = trim((string) ($row['satuan'] ?? 'Pcs'));
            $price = $this->parseAmount($row['harga rata rata'] ?? $row['harga'] ?? $row['default price'] ?? '0');

            $existing = ConstructionMaterial::query()
                ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
                ->first();

            if ($existing) {
                $existing->update([
                    'category' => $category !== '' ? $category : $existing->category,
                    'unit' => $unit !== '' ? $unit : $existing->unit,
                    'default_price' => $price > 0 ? $price : $existing->default_price,
                ]);
            } else {
                $code = trim((string) ($row['kode'] ?? ''));
                ConstructionMaterial::query()->create([
                    'code' => $code !== '' ? $code : $this->finance->nextCode('construction_materials', 'code', 'ITM', 3),
                    'name' => $name,
                    'category' => $category !== '' ? $category : 'Material',
                    'unit' => $unit !== '' ? $unit : 'Pcs',
                    'default_price' => $price,
                    'is_active' => true,
                    'notes' => 'Impor Holsite',
                ]);
            }

            $summary['materials_upserted']++;
        }
    }

    /**
     * @param  array<string, mixed>  $summary
     */
    private function resolveDefaultAccount(?int $accountId, array &$summary): ConstructionAccount
    {
        if ($accountId) {
            $found = ConstructionAccount::query()->find($accountId);
            if ($found) {
                return $found;
            }
        }

        $first = ConstructionAccount::query()->where('is_active', true)->orderBy('id')->first();
        if ($first) {
            return $first;
        }

        return $this->findOrCreateAccount('Bank Utama', $summary);
    }

    /**
     * @param  array<string, mixed>  $summary
     */
    private function findOrCreateAccount(string $name, array &$summary): ConstructionAccount
    {
        $clean = trim($name);
        $lower = mb_strtolower($clean);
        $existing = ConstructionAccount::query()
            ->whereRaw('LOWER(name) = ?', [$lower])
            ->orWhereRaw('LOWER(bank_name) = ?', [$lower])
            ->orderBy('id')
            ->first();

        if ($existing) {
            return $existing;
        }

        $isPettyCash = (bool) preg_match('/\b(kas|petty|tunai|cash)\b/i', $clean);
        $isBank = ! $isPettyCash;
        $prefix = $isBank ? 'BNK' : 'KAS';
        $code = $this->finance->nextCode('construction_accounts', 'code', $prefix, 4);

        $created = ConstructionAccount::query()->create([
            'code' => $code,
            'name' => $clean,
            'account_type' => $isBank ? 'bank' : 'petty_cash',
            'bank_name' => $isBank ? $clean : null,
            'opening_balance' => 0,
            'is_active' => true,
            'notes' => 'Otomatis dibuat dari migrasi Holsite',
        ]);

        $summary['accounts_created']++;

        return $created;
    }

    /**
     * @param  array<string, mixed>  $summary
     */
    private function findOrCreateSupplier(string $name, string $category, array &$summary): ConstructionSupplier
    {
        $clean = trim($name);
        $existing = ConstructionSupplier::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($clean)])
            ->first();

        if ($existing) {
            return $existing;
        }

        $created = ConstructionSupplier::query()->create([
            'code' => $this->finance->nextCode('construction_suppliers', 'code', 'SUP', 3),
            'name' => $clean,
            'category' => $category,
            'is_active' => true,
            'notes' => 'Otomatis dibuat dari migrasi Holsite',
        ]);

        $summary['suppliers_created']++;

        return $created;
    }

    /**
     * @param  array<string, mixed>  $summary
     */
    private function findOrCreateWorker(
        string $name,
        string $roleLabel,
        int $dailyRate,
        ?string $ptkpStatus,
        array &$summary,
    ): ConstructionWorker {
        $clean = trim($name);
        $existing = ConstructionWorker::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($clean)])
            ->first();

        if ($existing) {
            $updates = [];
            if ($ptkpStatus && ! $existing->ptkp_status) {
                $updates['ptkp_status'] = $ptkpStatus;
            }
            if ($dailyRate > 0 && (int) $existing->daily_rate <= 0) {
                $updates['daily_rate'] = $dailyRate;
            }
            if ($updates !== []) {
                $existing->update($updates);
            }

            return $existing;
        }

        $created = ConstructionWorker::query()->create([
            'code' => $this->finance->nextCode('construction_workers', 'code', 'WRK', 3),
            'name' => $clean,
            'role_type' => $this->mapRoleType($roleLabel),
            'specialty' => $roleLabel,
            'daily_rate' => max(0, $dailyRate),
            'overtime_hourly_rate' => $dailyRate > 0 ? (int) round($dailyRate / 8) : 0,
            'pay_cycle' => 'daily',
            'employment_type' => 'harian',
            'ptkp_status' => $ptkpStatus,
            'is_active' => true,
            'notes' => 'Otomatis dibuat dari migrasi Holsite',
        ]);

        $summary['workers_created']++;

        return $created;
    }

    private function ensureProjectWorker(Project $project, ConstructionWorker $worker, string $roleLabel, int $dailyRate): void
    {
        $existing = ConstructionProjectWorker::query()
            ->where('project_id', $project->id)
            ->where('worker_id', $worker->id)
            ->first();

        if ($existing) {
            if ($dailyRate > 0 && (int) $existing->daily_rate <= 0) {
                $existing->update(['daily_rate' => $dailyRate]);
            }

            return;
        }

        ConstructionProjectWorker::query()->create([
            'project_id' => $project->id,
            'worker_id' => $worker->id,
            'role_in_project' => $roleLabel !== '' ? $roleLabel : 'Tukang',
            'daily_rate' => $dailyRate > 0 ? $dailyRate : (int) $worker->daily_rate,
            'overtime_hourly_rate' => (int) $worker->overtime_hourly_rate,
            'joined_at' => $project->start_date?->format('Y-m-d') ?? Carbon::today()->format('Y-m-d'),
            'is_active' => true,
            'notes' => 'Impor Holsite',
        ]);
    }

    private function findOrCreateClientTerm(Project $project, string $milestone, int $fallbackAmount): ConstructionClientTerm
    {
        $existing = ConstructionClientTerm::query()
            ->where('project_id', $project->id)
            ->whereRaw('LOWER(name) = ?', [mb_strtolower(trim($milestone))])
            ->first();

        if ($existing) {
            return $existing;
        }

        $nextOrder = (int) ConstructionClientTerm::query()->where('project_id', $project->id)->max('sort_order') + 1;
        $contract = (int) ($project->estimated_budget ?? 0);
        $pct = $contract > 0 ? round(($fallbackAmount / $contract) * 100, 1) : 0.0;

        return ConstructionClientTerm::query()->create([
            'project_id' => $project->id,
            'name' => trim($milestone),
            'percentage' => $pct,
            'amount' => $fallbackAmount,
            'sort_order' => $nextOrder,
            'notes' => 'Otomatis dibuat dari migrasi Holsite',
        ]);
    }

    private function normalizeHeader(string $header): string
    {
        $lower = mb_strtolower(trim($header));
        $normalized = preg_replace('/[^a-z0-9]+/i', ' ', $lower) ?? $lower;

        return trim($normalized);
    }

    private function isTotalOrEmptyRow(string $firstCol): bool
    {
        $clean = mb_strtolower(trim($firstCol));

        return $clean === '' || $clean === 'total' || Str::startsWith($clean, 'total ');
    }

    private function parseAmount(string $raw): int
    {
        $clean = preg_replace('/[^\d\-.,]/', '', trim($raw)) ?? '';
        if ($clean === '' || $clean === '-') {
            return 0;
        }

        if (str_contains($clean, '.') && str_contains($clean, ',')) {
            $clean = str_replace('.', '', $clean);
            $clean = str_replace(',', '.', $clean);
        } elseif (substr_count($clean, '.') > 1) {
            $clean = str_replace('.', '', $clean);
        } elseif (str_contains($clean, ',') && ! str_contains($clean, '.')) {
            $parts = explode(',', $clean);
            if (strlen(end($parts)) === 3) {
                $clean = str_replace(',', '', $clean);
            } else {
                $clean = str_replace(',', '.', $clean);
            }
        }

        return max(0, (int) round((float) $clean));
    }

    private function parseQuantity(string $raw): float
    {
        $clean = preg_replace('/[^\d\-.,]/', '', trim($raw)) ?? '';
        if ($clean === '' || $clean === '-') {
            return 0.0;
        }

        if (str_contains($clean, '.') && str_contains($clean, ',')) {
            $clean = str_replace('.', '', $clean);
            $clean = str_replace(',', '.', $clean);
        } elseif (substr_count($clean, '.') > 1) {
            $clean = str_replace('.', '', $clean);
        } elseif (str_contains($clean, '.') && ! str_contains($clean, ',')) {
            $parts = explode('.', $clean);
            if (strlen(end($parts)) === 3) {
                $clean = str_replace('.', '', $clean);
            }
        } elseif (str_contains($clean, ',') && ! str_contains($clean, '.')) {
            $clean = str_replace(',', '.', $clean);
        }

        return max(0.0, (float) $clean);
    }

    private function parseFloat(string $raw): float
    {
        $clean = preg_replace('/[^\d\-.,]/', '', trim($raw)) ?? '';
        if ($clean === '' || $clean === '-') {
            return 0.0;
        }

        $clean = str_replace(',', '.', $clean);

        return max(0.0, (float) $clean);
    }

    private function parseDate(string $raw): ?Carbon
    {
        $clean = trim($raw);
        if ($clean === '' || $clean === '-') {
            return null;
        }

        try {
            return Carbon::parse($clean);
        } catch (\Throwable) {
            return null;
        }
    }

    private function mapRoleType(string $roleLabel): string
    {
        $lower = mb_strtolower($roleLabel);

        return match (true) {
            str_contains($lower, 'mandor') => 'mandor',
            str_contains($lower, 'kenek') || str_contains($lower, 'pembantu') => 'kenek',
            str_contains($lower, 'operator') => 'operator',
            str_contains($lower, 'pengawas') => 'pengawas',
            str_contains($lower, 'arsitek') || str_contains($lower, 'drafter') => 'arsitek',
            str_contains($lower, 'admin') => 'admin_proyek',
            str_contains($lower, 'tukang') => 'tukang',
            default => 'lainnya',
        };
    }
}
