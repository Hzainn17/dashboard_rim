<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\ConstructionDailyReport;
use App\Models\ConstructionProjectWorker;
use App\Models\ConstructionWagePayroll;
use App\Models\ConstructionWagePayrollItem;
use App\Models\ConstructionWorker;
use App\Models\ConstructionWorkerAdvance;
use App\Models\ConstructionWorkerAttendance;
use App\Models\OfficeSetting;
use App\Models\PlanningQuote;
use App\Models\Project;
use App\Models\User;
use App\Services\ConstructionFinanceService;
use App\Services\ConstructionPhase2Service;
use App\Services\HolsiteDailyReportPdfImportService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ConstructionProjectPhase2Controller extends Controller
{
    public function __construct(
        public ConstructionFinanceService $finance,
        public ConstructionPhase2Service $phase2,
    ) {}

    private function authorizeProject(Request $request, Project $project): User
    {
        $user = $request->user();
        abort_unless($user instanceof User && $user->isAdmin(), 403);
        abort_unless($project->hasFieldSite(), 404);

        return $user;
    }

    /**
     * Assign an existing master worker (or quick-create a new one) to a construction project.
     */
    public function storeTeamMember(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeProject($request, $project);

        $validated = $request->validate([
            'create_new' => ['nullable', 'boolean'],
            'worker_id' => ['required_without:create_new', 'nullable', 'exists:construction_workers,id'],
            'name' => ['required_if:create_new,true,1', 'nullable', 'string', 'max:255'],
            'role_type' => ['nullable', Rule::in(array_keys(ConstructionWorker::ROLE_TYPES))],
            'specialty' => ['nullable', 'string', 'max:100'],
            'phone' => ['nullable', 'string', 'max:64'],
            'pay_cycle' => ['nullable', Rule::in(array_keys(ConstructionWorker::PAY_CYCLES))],
            'employment_type' => ['nullable', Rule::in(array_keys(ConstructionWorker::EMPLOYMENT_TYPES))],
            'ptkp_status' => ['nullable', Rule::in(ConstructionWorker::PTKP_OPTIONS)],
            'bank_name' => ['nullable', 'string', 'max:100'],
            'bank_account' => ['nullable', 'string', 'max:64'],
            'role_in_project' => ['nullable', 'string', 'max:64'],
            'daily_rate' => ['nullable', 'integer', 'min:0'],
            'overtime_hourly_rate' => ['nullable', 'integer', 'min:0'],
            'joined_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:255'],
        ]);

        $dailyRate = (int) ($validated['daily_rate'] ?? 0);
        $overtimeRate = (int) ($validated['overtime_hourly_rate'] ?? 0);

        if (! empty($validated['create_new'])) {
            $code = $this->finance->nextCode('construction_workers', 'code', 'WRK', 3);
            $worker = ConstructionWorker::query()->create([
                'code' => $code,
                'name' => trim((string) $validated['name']),
                'role_type' => $validated['role_type'] ?? 'tukang',
                'specialty' => isset($validated['specialty']) ? trim((string) $validated['specialty']) : null,
                'phone' => $validated['phone'] ?? null,
                'pay_cycle' => $validated['pay_cycle'] ?? 'daily',
                'employment_type' => $validated['employment_type'] ?? 'harian',
                'ptkp_status' => $validated['ptkp_status'] ?? 'TK/0',
                'bank_name' => ! empty($validated['bank_name']) ? trim((string) $validated['bank_name']) : null,
                'bank_account' => ! empty($validated['bank_account']) ? trim((string) $validated['bank_account']) : null,
                'daily_rate' => $dailyRate,
                'overtime_hourly_rate' => $overtimeRate,
                'is_active' => true,
            ]);
        } else {
            $worker = ConstructionWorker::query()->findOrFail((int) $validated['worker_id']);
        }

        $roleLabel = ! empty($validated['role_in_project'])
            ? trim((string) $validated['role_in_project'])
            : (ConstructionWorker::ROLE_TYPES[$worker->role_type] ?? 'Tukang');

        ConstructionProjectWorker::query()->updateOrCreate(
            [
                'project_id' => $project->id,
                'worker_id' => $worker->id,
            ],
            [
                'role_in_project' => $roleLabel,
                'daily_rate' => $dailyRate > 0 ? $dailyRate : (int) $worker->daily_rate,
                'overtime_hourly_rate' => $overtimeRate > 0 ? $overtimeRate : (int) $worker->overtime_hourly_rate,
                'joined_at' => $validated['joined_at'] ?? now()->format('Y-m-d'),
                'is_active' => true,
                'notes' => ! empty($validated['notes']) ? trim((string) $validated['notes']) : null,
            ],
        );

        ActivityLog::record(
            action: 'construction_team_assigned',
            description: "{$user->name} menambahkan {$worker->name} ({$roleLabel}) ke tim proyek {$project->resolvedProjectCode()}",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "{$worker->name} berhasil ditambahkan ke tim proyek.");
    }

    /**
     * Update a worker's role, rate, or active status on this project.
     */
    public function updateTeamMember(
        Request $request,
        Project $project,
        ConstructionProjectWorker $assignment,
    ): RedirectResponse {
        $this->authorizeProject($request, $project);
        abort_unless($assignment->project_id === $project->id, 404);

        $validated = $request->validate([
            'role_in_project' => ['nullable', 'string', 'max:64'],
            'daily_rate' => ['required', 'integer', 'min:0'],
            'overtime_hourly_rate' => ['nullable', 'integer', 'min:0'],
            'joined_at' => ['nullable', 'date'],
            'is_active' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:255'],
        ]);

        $assignment->update([
            'role_in_project' => isset($validated['role_in_project']) ? trim((string) $validated['role_in_project']) : $assignment->role_in_project,
            'daily_rate' => (int) $validated['daily_rate'],
            'overtime_hourly_rate' => (int) ($validated['overtime_hourly_rate'] ?? 0),
            'joined_at' => $validated['joined_at'] ?: $assignment->joined_at,
            'is_active' => $validated['is_active'] ?? $assignment->is_active,
            'notes' => array_key_exists('notes', $validated) ? ($validated['notes'] ? trim((string) $validated['notes']) : null) : $assignment->notes,
        ]);

        return redirect()->back()->with('success', 'Tarif dan peran kru proyek berhasil diperbarui.');
    }

    /**
     * Remove a worker assignment from this project.
     */
    public function destroyTeamMember(
        Request $request,
        Project $project,
        ConstructionProjectWorker $assignment,
    ): RedirectResponse {
        $this->authorizeProject($request, $project);
        abort_unless($assignment->project_id === $project->id, 404);

        $assignment->delete();

        return redirect()->back()->with('success', 'Pekerja berhasil dikeluarkan dari daftar kru proyek.');
    }

    /**
     * Detach multiple selected workers from this project in one action.
     */
    public function bulkDestroyTeamMembers(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeProject($request, $project);

        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
        ]);

        $deleted = ConstructionProjectWorker::query()
            ->where('project_id', $project->id)
            ->whereIn('id', $validated['ids'])
            ->delete();

        ActivityLog::record(
            action: 'construction_team_bulk_detached',
            description: "{$user->name} melepas {$deleted} pekerja dari proyek {$project->resolvedProjectCode()}",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "{$deleted} pekerja berhasil dilepas dari proyek.");
    }

    /**
     * Update a single worker line item inside a wage payroll and keep totals synced.
     */
    public function updatePayrollItem(
        Request $request,
        Project $project,
        ConstructionWagePayroll $payroll,
        ConstructionWagePayrollItem $item,
    ): RedirectResponse {
        $user = $this->authorizeProject($request, $project);
        abort_unless($payroll->project_id === $project->id && $item->payroll_id === $payroll->id, 404);

        $validated = $request->validate([
            'days_worked' => ['required', 'numeric', 'min:0'],
            'overtime_hours' => ['required', 'numeric', 'min:0'],
            'base_wage' => ['required', 'integer', 'min:0'],
            'overtime_wage' => ['required', 'integer', 'min:0'],
            'bonus_amount' => ['required', 'integer', 'min:0'],
            'pph21_amount' => ['required', 'integer', 'min:0'],
            'other_deduction' => ['required', 'integer', 'min:0'],
            'notes' => ['nullable', 'string', 'max:255'],
        ]);

        $updated = $this->phase2->updateWagePayrollItem($payroll, $item, $validated);

        ActivityLog::record(
            action: 'construction_payroll_item_updated',
            description: "{$user->name} memperbarui rincian gaji {$updated->worker_name} pada voucher {$payroll->ref_no}",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Rincian gaji {$updated->worker_name} berhasil diperbarui.");
    }

    /**
     * Save daily attendance workstation entries for a project.
     */
    public function saveAttendance(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeProject($request, $project);

        $validated = $request->validate([
            'attendance_date' => ['required', 'date'],
            'mode' => ['nullable', Rule::in(['full', 'check_in', 'check_out'])],
            'entries' => ['required', 'array', 'min:1'],
            'entries.*.worker_id' => ['required', 'exists:construction_workers,id'],
            'entries.*.status' => ['required', Rule::in(array_keys(ConstructionWorkerAttendance::STATUSES))],
            'entries.*.clock_in' => ['nullable', 'string', 'max:10'],
            'entries.*.clock_out' => ['nullable', 'string', 'max:10'],
            'entries.*.overtime_hours' => ['nullable', 'numeric', 'min:0', 'max:16'],
            'entries.*.deduction_amount' => ['nullable', 'integer', 'min:0'],
            'entries.*.notes' => ['nullable', 'string', 'max:255'],
        ]);

        $mode = (string) ($validated['mode'] ?? 'full');

        $count = $this->phase2->saveDailyAttendanceBatch(
            $project,
            $validated['attendance_date'],
            $validated['entries'],
            $user->id,
            $mode,
        );

        $modeLabel = match ($mode) {
            'check_in' => 'Absensi Pagi (Jam Masuk)',
            'check_out' => 'Absensi Sore (Jam Pulang)',
            default => 'Absensi',
        };

        ActivityLog::record(
            action: 'construction_attendance_saved',
            description: "{$user->name} menyimpan {$modeLabel} {$count} pekerja proyek {$project->resolvedProjectCode()} tanggal {$validated['attendance_date']}",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "{$modeLabel} {$count} pekerja tanggal {$validated['attendance_date']} berhasil disimpan.");
    }

    /**
     * Export project worker attendance recap as CSV (UTF-8 BOM for Excel).
     */
    public function exportAttendanceCsv(Request $request, Project $project): StreamedResponse
    {
        $this->authorizeProject($request, $project);

        $date = $request->query('date');
        $from = $request->query('from');
        $to = $request->query('to');
        $customName = Str::slug((string) $request->query('filename', ''));

        $query = $project->constructionWorkerAttendances()
            ->with('worker:id,code,name,role_type')
            ->orderByDesc('attendance_date')
            ->orderBy('worker_id');

        if (is_string($from) && $from !== '') {
            $query->whereDate('attendance_date', '>=', $from);
        }
        if (is_string($to) && $to !== '') {
            $query->whereDate('attendance_date', '<=', $to);
        }
        if ((! is_string($from) || $from === '') && (! is_string($to) || $to === '') && is_string($date) && $date !== '') {
            $query->whereDate('attendance_date', $date);
        }

        $rows = $query->get();
        $suffix = (is_string($from) && $from !== '' && is_string($to) && $to !== '')
            ? "{$from}-sd-{$to}"
            : (is_string($date) && $date !== '' ? $date : 'semua');
        $filename = ($customName !== '' ? $customName : 'Rekap-Absensi-'.Str::slug($project->resolvedProjectCode()).'-'.$suffix).'.csv';

        return response()->streamDownload(function () use ($rows): void {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, [
                'Tanggal', 'Kode', 'Nama Pekerja', 'Status', 'Jam Masuk', 'Jam Pulang',
                'Durasi (Menit)', 'Lembur (Jam)', 'Upah Pokok', 'Upah Lembur', 'Potongan', 'Total Upah', 'Catatan',
            ]);
            foreach ($rows as $row) {
                fputcsv($out, [
                    $row->attendance_date->format('Y-m-d'),
                    $row->worker?->code ?? '',
                    $row->worker?->name ?? '',
                    ConstructionWorkerAttendance::STATUSES[$row->status] ?? $row->status,
                    $row->clock_in ?? '',
                    $row->clock_out ?? '',
                    (int) $row->work_minutes,
                    (float) $row->overtime_hours,
                    (int) $row->base_wage,
                    (int) $row->overtime_wage,
                    (int) $row->deduction_amount,
                    (int) $row->total_wage,
                    $row->notes ?? '',
                ]);
            }
            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Export project worker attendance recap as PDF with custom date range and paper options.
     */
    public function exportAttendancePdf(Request $request, Project $project): HttpResponse
    {
        $this->authorizeProject($request, $project);

        $from = is_string($request->query('from')) && $request->query('from') !== '' ? (string) $request->query('from') : null;
        $to = is_string($request->query('to')) && $request->query('to') !== '' ? (string) $request->query('to') : null;
        $orientation = $request->query('orientation') === 'portrait' ? 'portrait' : 'landscape';
        $paperQuery = strtolower((string) $request->query('paper', 'a4'));
        $paper = in_array($paperQuery, ['a4', 'letter', 'legal'], true) ? $paperQuery : 'a4';
        $customName = Str::slug((string) $request->query('filename', ''));
        $projectCode = $project->resolvedProjectCode();

        $query = $project->constructionWorkerAttendances()
            ->with('worker:id,code,name,role_type')
            ->orderBy('attendance_date')
            ->orderBy('worker_id');

        if ($from) {
            $query->whereDate('attendance_date', '>=', $from);
        }
        if ($to) {
            $query->whereDate('attendance_date', '<=', $to);
        }

        $rows = $query->get();

        $totals = [
            'present' => $rows->where('status', 'present')->count(),
            'half_day' => $rows->where('status', 'half_day')->count(),
            'sick' => $rows->where('status', 'sick')->count(),
            'permit' => $rows->where('status', 'permit')->count(),
            'absent' => $rows->where('status', 'absent')->count(),
            'overtime_hours' => round((float) $rows->sum('overtime_hours'), 1),
            'deduction_amount' => (int) $rows->sum('deduction_amount'),
            'total_wage' => (int) $rows->sum('total_wage'),
        ];

        $office = OfficeSetting::current();
        $logoDataUri = $this->resolveDataUri($office->company_logo_url ?: '/rim-projects-logo.png');

        $suffix = ($from && $to) ? "{$from}-sd-{$to}" : 'semua';
        $filename = ($customName !== '' ? $customName : 'rekap-absensi-'.Str::slug($projectCode).'-'.$suffix).'.pdf';

        $pdf = Pdf::loadView('construction.project-attendance-pdf', [
            'project' => $project,
            'projectCode' => $projectCode,
            'rows' => $rows,
            'from' => $from,
            'to' => $to,
            'totals' => $totals,
            'logoDataUri' => $logoDataUri,
        ])
            ->setPaper($paper, $orientation)
            ->setOption('isPhpEnabled', true);

        return $request->boolean('inline')
            ? $pdf->stream($filename)
            : $pdf->download($filename);
    }

    /**
     * Record a kasbon (cash advance) payout to a worker on this project.
     */
    public function storeAdvance(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeProject($request, $project);

        $validated = $request->validate([
            'worker_id' => ['required', 'exists:construction_workers,id'],
            'account_id' => ['required', 'exists:construction_accounts,id'],
            'advance_date' => ['required', 'date'],
            'amount' => ['required', 'integer', 'min:1'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $advance = $this->phase2->recordWorkerAdvance($project, $validated, $user->id);

        ActivityLog::record(
            action: 'construction_worker_advance_created',
            description: "{$user->name} mencatat kasbon {$advance->ref_no} ({$advance->worker?->name}) Rp ".number_format($advance->amount, 0, ',', '.'),
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Kasbon {$advance->ref_no} berhasil dicairkan & tercatat di Kas/Keuangan proyek.");
    }

    /**
     * Delete an un-deducted worker advance.
     */
    public function destroyAdvance(
        Request $request,
        Project $project,
        ConstructionWorkerAdvance $advance,
    ): RedirectResponse {
        $this->authorizeProject($request, $project);
        abort_unless($advance->project_id === $project->id, 404);

        if ((int) $advance->repaid_amount > 0) {
            return redirect()->back()->with('error', 'Kasbon yang sudah dipotong pada pembayaran upah tidak dapat dihapus.');
        }

        $ref = $advance->ref_no;
        $this->phase2->deleteWorkerAdvance($advance);

        return redirect()->back()->with('success', "Kasbon {$ref} berhasil dihapus dan mutasi kas terkait telah dibatalkan.");
    }

    /**
     * Record a weekly wage payroll batch with FIFO kasbon deductions.
     */
    public function storePayroll(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeProject($request, $project);

        $validated = $request->validate([
            'period_start' => ['required', 'date'],
            'period_end' => ['required', 'date', 'after_or_equal:period_start'],
            'payment_date' => ['required', 'date'],
            'cycle_type' => ['nullable', Rule::in(['weekly', 'biweekly', 'monthly'])],
            'account_id' => ['required', 'exists:construction_accounts,id'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.worker_id' => ['required', 'exists:construction_workers,id'],
            'items.*.days_worked' => ['required', 'numeric', 'min:0'],
            'items.*.overtime_hours' => ['nullable', 'numeric', 'min:0'],
            'items.*.base_wage' => ['required', 'integer', 'min:0'],
            'items.*.overtime_wage' => ['nullable', 'integer', 'min:0'],
            'items.*.bonus_amount' => ['nullable', 'integer', 'min:0'],
            'items.*.pph21_amount' => ['nullable', 'integer', 'min:0'],
            'items.*.other_deduction' => ['nullable', 'integer', 'min:0'],
            'items.*.kasbon_deduction' => ['nullable', 'integer', 'min:0'],
            'items.*.notes' => ['nullable', 'string', 'max:255'],
        ]);

        $payroll = $this->phase2->recordWagePayroll($project, $validated, $user->id);

        ActivityLog::record(
            action: 'construction_wage_payroll_created',
            description: "{$user->name} mencatat pembayaran upah {$payroll->ref_no} neto Rp ".number_format($payroll->net_paid_total, 0, ',', '.'),
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Pembayaran upah {$payroll->ref_no} berhasil dicatat & tersinkron ke Kas/Keuangan proyek.");
    }

    /**
     * Delete a wage payroll batch and reverse its expense & kasbon deductions.
     */
    public function destroyPayroll(
        Request $request,
        Project $project,
        ConstructionWagePayroll $payroll,
    ): RedirectResponse {
        $user = $this->authorizeProject($request, $project);
        abort_unless($payroll->project_id === $project->id, 404);

        $ref = $payroll->ref_no;
        $this->phase2->deleteWagePayroll($payroll);

        ActivityLog::record(
            action: 'construction_wage_payroll_deleted',
            description: "{$user->name} menghapus pembayaran upah {$ref} pada {$project->resolvedProjectCode()}",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Pembayaran upah {$ref} berhasil dibatalkan dan potongan kasbon dikembalikan.");
    }

    /**
     * Download PDF slip/rekap for a weekly wage payroll batch.
     */
    public function pdfPayroll(
        Request $request,
        Project $project,
        ConstructionWagePayroll $payroll,
    ): HttpResponse {
        $this->authorizeProject($request, $project);
        abort_unless($payroll->project_id === $project->id, 404);

        $payroll->load(['items', 'account', 'creator']);
        $office = OfficeSetting::current();
        $logoDataUri = $this->resolveDataUri($office->company_logo_url ?: '/rim-projects-logo.png');
        $stampDataUri = $this->resolveBrandAssetDataUri('rim-stamp.png');
        $signatureDataUri = $this->resolveBrandAssetDataUri('rim-signature.png');
        $slug = Str::slug($project->resolvedProjectCode().'-'.$payroll->ref_no) ?: 'slip-upah';

        return Pdf::loadView('construction.payroll-pdf', [
            'project' => $project,
            'payroll' => $payroll,
            'office' => $office,
            'logoDataUri' => $logoDataUri,
            'stampDataUri' => $stampDataUri,
            'signatureDataUri' => $signatureDataUri,
            'terbilang' => PlanningQuote::terbilang((int) $payroll->net_paid_total),
        ])
            ->setPaper('a4', 'portrait')
            ->download("Rekap-Upah-{$slug}.pdf");
    }

    /**
     * Create or update a daily field report (LHP).
     */
    public function storeDailyReport(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeProject($request, $project);

        $validated = $request->validate([
            'report_id' => ['nullable', 'integer'],
            'report_date' => ['required', 'date'],
            'weather_morning' => ['required', Rule::in(array_keys(ConstructionDailyReport::WEATHERS))],
            'weather_afternoon' => ['required', Rule::in(array_keys(ConstructionDailyReport::WEATHERS))],
            'progress_percent' => ['nullable', 'integer', 'min:0', 'max:100'],
            'status' => ['nullable', Rule::in(['draft', 'final'])],
            'sync_project_progress' => ['nullable', 'boolean'],
            'work_summary' => ['required', 'string', 'max:3000'],
            'work_items' => ['nullable', 'array'],
            'work_items.*.title' => ['nullable', 'string', 'max:255'],
            'work_items.*.area' => ['nullable', 'string', 'max:120'],
            'work_items.*.volume' => ['nullable', 'string', 'max:80'],
            'work_items.*.status' => ['nullable', Rule::in(['proses', 'selesai', 'kendala'])],
            'work_items.*.notes' => ['nullable', 'string', 'max:500'],
            'issues' => ['nullable', 'string', 'max:2000'],
            'tomorrow_plan' => ['nullable', 'string', 'max:2000'],
            'existing_photos' => ['nullable', 'array'],
            'existing_photos.*.type' => ['nullable', Rule::in(['before', 'after', 'progress'])],
            'existing_photos.*.url' => ['nullable', 'string', 'max:500'],
            'existing_photos.*.caption' => ['nullable', 'string', 'max:255'],
            'existing_photos.*.work_item_index' => ['nullable', 'integer', 'min:0'],
            'new_photos' => ['nullable', 'array', 'max:16'],
            'new_photos.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'new_photo_types' => ['nullable', 'array'],
            'new_photo_types.*' => ['nullable', Rule::in(['before', 'after', 'progress'])],
            'new_photo_captions' => ['nullable', 'array'],
            'new_photo_captions.*' => ['nullable', 'string', 'max:255'],
            'new_photo_work_item_indices' => ['nullable', 'array'],
            'new_photo_work_item_indices.*' => ['nullable', 'integer', 'min:0'],
        ]);

        /** @var list<UploadedFile> $uploadedPhotos */
        $uploadedPhotos = array_values(array_filter(
            (array) $request->file('new_photos', []),
            fn ($f): bool => $f instanceof UploadedFile,
        ));

        $report = $this->phase2->saveDailyReport($project, $validated, $uploadedPhotos, $user->id);

        ActivityLog::record(
            action: 'construction_daily_report_saved',
            description: "{$user->name} menyimpan Laporan Harian {$report->ref_no} ({$project->resolvedProjectCode()}) tanggal {$report->report_date->format('Y-m-d')}",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Laporan Harian {$report->ref_no} berhasil disimpan.");
    }

    /**
     * Toggle a daily field report status between 'draft' and 'final'.
     */
    public function updateDailyReportStatus(
        Request $request,
        Project $project,
        ConstructionDailyReport $report,
    ): RedirectResponse {
        $this->authorizeProject($request, $project);
        abort_unless($report->project_id === $project->id, 404);

        $validated = $request->validate([
            'status' => ['required', Rule::in(['draft', 'final'])],
        ]);

        $report->update(['status' => $validated['status']]);
        $label = $validated['status'] === 'final' ? 'Final' : 'Draft';

        return redirect()->back()->with('success', "Status Laporan Harian {$report->ref_no} diubah menjadi {$label}.");
    }

    /**
     * Delete a daily field report (LHP).
     */
    public function destroyDailyReport(
        Request $request,
        Project $project,
        ConstructionDailyReport $report,
    ): RedirectResponse {
        $this->authorizeProject($request, $project);
        abort_unless($report->project_id === $project->id, 404);

        $ref = $report->ref_no;
        $report->delete();

        return redirect()->back()->with('success', "Laporan Harian {$ref} berhasil dihapus.");
    }

    /**
     * Bulk-import multiple Holsite Daily Report (LHP) PDFs (Client or Company format) including embedded photos.
     */
    public function importDailyReportsPdf(
        Request $request,
        Project $project,
        HolsiteDailyReportPdfImportService $importer,
    ): RedirectResponse {
        $user = $this->authorizeProject($request, $project);

        $validated = $request->validate([
            'pdfs' => ['required', 'array', 'min:1', 'max:50'],
            'pdfs.*' => ['required', 'file', 'mimes:pdf', 'max:15360'],
            'overwrite' => ['nullable', 'boolean'],
        ]);

        /** @var list<UploadedFile> $pdfFiles */
        $pdfFiles = array_values(array_filter(
            (array) $request->file('pdfs', []),
            fn ($f): bool => $f instanceof UploadedFile,
        ));

        $summary = $importer->importFiles(
            project: $project,
            files: $pdfFiles,
            fallbackUserId: $user->id,
            overwrite: $request->boolean('overwrite'),
        );

        ActivityLog::record(
            action: 'construction_daily_reports_imported_pdf',
            description: "{$user->name} mengimpor LHP PDF Holsite ({$project->resolvedProjectCode()}): {$summary['imported']} baru, {$summary['updated']} diperbarui, {$summary['skipped']} dilewati, {$summary['photos_extracted']} foto.",
            reference: $project,
            user: $user,
        );

        if ($summary['imported'] === 0 && $summary['updated'] === 0 && $summary['skipped'] === 0) {
            $err = $summary['warnings'][0] ?? 'Tidak ada Laporan Harian yang berhasil diekstrak dari PDF.';

            return redirect()->back()->with('error', $err);
        }

        $parts = [];
        if ($summary['imported'] > 0) {
            $parts[] = "{$summary['imported']} laporan baru";
        }
        if ($summary['updated'] > 0) {
            $parts[] = "{$summary['updated']} diperbarui";
        }
        if ($summary['skipped'] > 0) {
            $parts[] = "{$summary['skipped']} dilewati (sudah ada)";
        }
        if ($summary['photos_extracted'] > 0) {
            $parts[] = "{$summary['photos_extracted']} foto diekstrak";
        }

        $message = 'Import PDF LHP Holsite selesai: '.implode(', ', $parts).'.';
        if (! empty($summary['warnings'])) {
            $message .= ' Catatan: '.implode(' ', array_slice($summary['warnings'], 0, 2));
        }

        return redirect()->back()->with('success', $message);
    }

    /**
     * Download PDF for a daily field report (LHP) — supports 'client' (no purchase costs) & 'company' (full) versions.
     */
    public function pdfDailyReport(
        Request $request,
        Project $project,
        ConstructionDailyReport $report,
    ): HttpResponse {
        $this->authorizeProject($request, $project);
        abort_unless($report->project_id === $project->id, 404);

        $audience = $request->query('audience') === 'client' ? 'client' : 'company';
        $isClientVersion = $audience === 'client';

        $report->load('creator:id,name');
        $office = OfficeSetting::current();
        $logoDataUri = $this->resolveDataUri($office->company_logo_url ?: '/rim-projects-logo.png');
        $stampDataUri = $this->resolveBrandAssetDataUri('rim-stamp.png');
        $signatureDataUri = $this->resolveBrandAssetDataUri('rim-signature.png');
        $snapshot = $this->phase2->buildDailyReportAutoSnapshot($project, $report->report_date->format('Y-m-d'));

        $idMonthsLong = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
        ];
        $rd = $report->report_date;
        $reportDateLong = $rd
            ? $rd->format('d').' '.($idMonthsLong[(int) $rd->month] ?? $rd->format('F')).' '.$rd->format('Y')
            : '-';

        $weatherLabel = match ($report->weather_morning) {
            'cerah' => 'Cerah',
            'berawan' => 'Mendung',
            'hujan_ringan' => 'Hujan',
            'hujan_deras' => 'Hujan Lebat',
            default => ConstructionDailyReport::WEATHERS[$report->weather_morning] ?? $report->weather_morning,
        };

        $embeddedPhotos = [];
        foreach ($report->photos ?? [] as $photo) {
            if (! is_array($photo) || empty($photo['url'])) {
                continue;
            }
            $embeddedPhotos[] = [
                'type' => (string) ($photo['type'] ?? 'progress'),
                'caption' => $photo['caption'] ?? null,
                'work_item_index' => isset($photo['work_item_index']) && $photo['work_item_index'] !== ''
                    ? (int) $photo['work_item_index']
                    : null,
                'data_uri' => $this->resolveDataUri((string) $photo['url']),
            ];
        }

        $slug = Str::slug($project->resolvedProjectCode().'-'.$report->ref_no) ?: 'lhp';
        $prefix = $isClientVersion ? 'LHP-Klien' : 'LHP-Perusahaan';
        $filename = "{$prefix}-{$slug}.pdf";

        $pdf = Pdf::loadView('construction.daily-report-pdf', [
            'project' => $project,
            'report' => $report,
            'snapshot' => $snapshot,
            'embeddedPhotos' => $embeddedPhotos,
            'office' => $office,
            'logoDataUri' => $logoDataUri,
            'stampDataUri' => $stampDataUri,
            'signatureDataUri' => $signatureDataUri,
            'audience' => $audience,
            'isClientVersion' => $isClientVersion,
            'reportDateLong' => $reportDateLong,
            'weatherLabel' => $weatherLabel,
        ])->setPaper('a4', 'portrait');

        return $request->boolean('inline')
            ? $pdf->stream($filename)
            : $pdf->download($filename);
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
