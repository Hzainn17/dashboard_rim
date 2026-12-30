<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\ConstructionDebt;
use App\Models\ConstructionEquipmentRental;
use App\Models\ConstructionMaterial;
use App\Models\ConstructionMaterialMovement;
use App\Models\ConstructionProjectMaterialImport;
use App\Models\ConstructionPurchaseItem;
use App\Models\ConstructionSubcontract;
use App\Models\ConstructionSubcontractPayment;
use App\Models\OfficeSetting;
use App\Models\Project;
use App\Models\User;
use App\Services\ConstructionFinanceService;
use App\Services\ConstructionPhase3Service;
use App\Services\HolsiteCsvImportService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ConstructionProjectPhase3Controller extends Controller
{
    public function __construct(
        public ConstructionFinanceService $finance,
        public ConstructionPhase3Service $phase3,
        public HolsiteCsvImportService $holsiteImport,
    ) {}

    private function authorizeProject(Request $request, Project $project): User
    {
        $user = $request->user();
        abort_unless($user instanceof User && $user->isAdmin(), 403);
        abort_unless($project->hasFieldSite(), 404);

        return $user;
    }

    public function storeSubcontract(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeProject($request, $project);

        $validated = $request->validate([
            'supplier_id' => ['nullable', 'exists:construction_suppliers,id'],
            'vendor_name' => ['nullable', 'string', 'max:255'],
            'contract_type' => ['required', Rule::in(array_keys(ConstructionSubcontract::CONTRACT_TYPES))],
            'payment_type' => ['nullable', Rule::in(array_keys(ConstructionSubcontract::PAYMENT_TYPES))],
            'scope_title' => ['required', 'string', 'max:255'],
            'scope_notes' => ['nullable', 'string', 'max:2000'],
            'contract_value' => ['required', 'integer', 'min:1'],
            'retention_percent' => ['nullable', 'numeric', 'min:0', 'max:50'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'payment_schedule_date' => ['nullable', 'date'],
            'terms' => ['nullable', 'array'],
            'terms.*.name' => ['required_with:terms', 'string', 'max:120'],
            'terms.*.percentage' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'terms.*.amount' => ['required_with:terms', 'integer', 'min:0'],
            'terms.*.required_progress_percent' => ['nullable', 'integer', 'min:0', 'max:100'],
            'terms.*.target_date' => ['nullable', 'date'],
            'terms.*.notes' => ['nullable', 'string', 'max:255'],
        ]);

        $subcontract = $this->phase3->createSubcontract($project, $validated, $user->id);

        ActivityLog::record(
            action: 'construction_subcontract_created',
            description: "{$user->name} membuat kontrak SPK {$subcontract->ref_no} ({$subcontract->vendor_name}) Rp ".number_format($subcontract->contract_value, 0, ',', '.'),
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Kontrak SPK {$subcontract->ref_no} berhasil dibuat.");
    }

    public function updateSubcontract(
        Request $request,
        Project $project,
        ConstructionSubcontract $subcontract,
    ): RedirectResponse {
        $this->authorizeProject($request, $project);
        abort_unless($subcontract->project_id === $project->id, 404);

        $validated = $request->validate([
            'supplier_id' => ['nullable', 'exists:construction_suppliers,id'],
            'vendor_name' => ['nullable', 'string', 'max:255'],
            'contract_type' => ['required', Rule::in(array_keys(ConstructionSubcontract::CONTRACT_TYPES))],
            'payment_type' => ['nullable', Rule::in(array_keys(ConstructionSubcontract::PAYMENT_TYPES))],
            'scope_title' => ['required', 'string', 'max:255'],
            'scope_notes' => ['nullable', 'string', 'max:2000'],
            'contract_value' => ['required', 'integer', 'min:1'],
            'retention_percent' => ['nullable', 'numeric', 'min:0', 'max:50'],
            'progress_percent' => ['nullable', 'integer', 'min:0', 'max:100'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date'],
            'payment_schedule_date' => ['nullable', 'date'],
            'status' => ['required', Rule::in(array_keys(ConstructionSubcontract::STATUSES))],
        ]);

        $this->phase3->updateSubcontract($subcontract, $validated);

        return redirect()->back()->with('success', "Kontrak SPK {$subcontract->ref_no} berhasil diperbarui.");
    }

    public function completeSubcontract(
        Request $request,
        Project $project,
        ConstructionSubcontract $subcontract,
    ): RedirectResponse {
        $user = $this->authorizeProject($request, $project);
        abort_unless($subcontract->project_id === $project->id, 404);

        $subcontract->update([
            'status' => 'completed',
            'progress_percent' => 100,
        ]);

        ActivityLog::record(
            action: 'construction_subcontract_completed',
            description: "{$user->name} menandai kontrak SPK {$subcontract->ref_no} ({$subcontract->vendor_name}) selesai.",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Kontrak SPK {$subcontract->ref_no} ditandai selesai.");
    }

    public function storeSubcontractAttachments(
        Request $request,
        Project $project,
        ConstructionSubcontract $subcontract,
    ): RedirectResponse {
        $user = $this->authorizeProject($request, $project);
        abort_unless($subcontract->project_id === $project->id, 404);

        $request->validate([
            'files' => ['required', 'array', 'min:1', 'max:10'],
            'files.*' => ['file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:10240'],
        ]);

        $attachments = is_array($subcontract->attachments) ? array_values($subcontract->attachments) : [];
        $uploadedFiles = $request->file('files', []);

        foreach ($uploadedFiles as $file) {
            if (! $file) {
                continue;
            }
            $originalName = $file->getClientOriginalName();
            $size = (int) $file->getSize();
            $mime = (string) ($file->getClientMimeType() ?: $file->getMimeType() ?: 'application/octet-stream');
            $url = $this->finance->storeUpload($file, 'spk');

            if ($url) {
                $attachments[] = [
                    'name' => $originalName,
                    'url' => $url,
                    'size' => $size,
                    'mime' => $mime,
                    'uploaded_at' => Carbon::now()->format('d M Y H:i'),
                ];
            }
        }

        $subcontract->update(['attachments' => $attachments]);

        ActivityLog::record(
            action: 'construction_subcontract_attachment_uploaded',
            description: "{$user->name} mengunggah ".count($uploadedFiles)." lampiran pada kontrak SPK {$subcontract->ref_no}.",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', count($uploadedFiles)." lampiran SPK {$subcontract->ref_no} berhasil diunggah.");
    }

    public function destroySubcontractAttachment(
        Request $request,
        Project $project,
        ConstructionSubcontract $subcontract,
        int $index,
    ): RedirectResponse {
        $this->authorizeProject($request, $project);
        abort_unless($subcontract->project_id === $project->id, 404);

        $attachments = is_array($subcontract->attachments) ? array_values($subcontract->attachments) : [];
        abort_unless(array_key_exists($index, $attachments), 404);

        $target = $attachments[$index];
        $url = is_array($target) ? (string) ($target['url'] ?? '') : '';

        if ($url !== '' && Str::startsWith($url, '/uploads/construction/')) {
            $baseDir = realpath(public_path('uploads/construction'));
            $fullPath = public_path(ltrim($url, '/'));
            $realFile = realpath($fullPath);
            if ($baseDir && $realFile && Str::startsWith($realFile, $baseDir.DIRECTORY_SEPARATOR) && File::exists($realFile)) {
                File::delete($realFile);
            }
        }

        unset($attachments[$index]);
        $subcontract->update(['attachments' => array_values($attachments)]);

        return redirect()->back()->with('success', "Lampiran SPK {$subcontract->ref_no} berhasil dihapus.");
    }

    public function destroySubcontract(
        Request $request,
        Project $project,
        ConstructionSubcontract $subcontract,
    ): RedirectResponse {
        $this->authorizeProject($request, $project);
        abort_unless($subcontract->project_id === $project->id, 404);

        if ($subcontract->payments()->exists()) {
            return redirect()->back()->with('error', 'Kontrak SPK yang sudah memiliki riwayat pembayaran tidak dapat dihapus. Hapus pembayarannya terlebih dahulu.');
        }

        $linkedDebt = ConstructionDebt::query()
            ->where('source_type', 'subcontract')
            ->where('source_id', $subcontract->id)
            ->first();

        if ($linkedDebt && $linkedDebt->payments()->exists()) {
            return redirect()->back()->with('error', 'Kontrak SPK ini sudah memiliki riwayat cicilan hutang. Hapus pembayarannya terlebih dahulu dari menu Hutang & Piutang.');
        }

        $linkedDebt?->delete();

        $ref = $subcontract->ref_no;
        $subcontract->delete();

        return redirect()->back()->with('success', "Kontrak SPK {$ref} berhasil dihapus.");
    }

    public function syncSubcontractTerms(
        Request $request,
        Project $project,
        ConstructionSubcontract $subcontract,
    ): RedirectResponse {
        $this->authorizeProject($request, $project);
        abort_unless($subcontract->project_id === $project->id, 404);

        $validated = $request->validate([
            'terms' => ['required', 'array', 'min:1'],
            'terms.*.id' => ['nullable', 'integer'],
            'terms.*.name' => ['required', 'string', 'max:120'],
            'terms.*.percentage' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'terms.*.amount' => ['required', 'integer', 'min:1'],
            'terms.*.required_progress_percent' => ['nullable', 'integer', 'min:0', 'max:100'],
            'terms.*.target_date' => ['nullable', 'date'],
            'terms.*.notes' => ['nullable', 'string', 'max:255'],
        ]);

        $this->phase3->syncSubcontractTerms($subcontract, $validated['terms']);

        return redirect()->back()->with('success', "Jadwal termin SPK {$subcontract->ref_no} berhasil disimpan.");
    }

    public function storeSubcontractProgress(
        Request $request,
        Project $project,
        ConstructionSubcontract $subcontract,
    ): RedirectResponse {
        $user = $this->authorizeProject($request, $project);
        abort_unless($subcontract->project_id === $project->id, 404);

        $validated = $request->validate([
            'progress_date' => ['required', 'date'],
            'progress_percent' => ['required', 'integer', 'min:0', 'max:100'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $this->phase3->recordSubcontractProgress($subcontract, $validated, $user->id);

        return redirect()->back()->with('success', "Progress SPK {$subcontract->ref_no} diperbarui menjadi {$validated['progress_percent']}%.");
    }

    public function storeSubcontractPayment(
        Request $request,
        Project $project,
        ConstructionSubcontract $subcontract,
    ): RedirectResponse {
        $user = $this->authorizeProject($request, $project);
        abort_unless($subcontract->project_id === $project->id, 404);

        $validated = $request->validate([
            'term_id' => ['required', 'exists:construction_subcontract_terms,id'],
            'account_id' => ['required', 'exists:construction_accounts,id'],
            'payment_date' => ['required', 'date'],
            'amount' => ['required', 'integer', 'min:1'],
            'reference_number' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:500'],
            'proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'proofs' => ['nullable', 'array', 'max:5'],
            'proofs.*' => ['file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        $proofUrls = [];
        foreach ($request->file('proofs', []) as $proofFile) {
            $stored = $this->finance->storeUpload($proofFile, 'sbp');
            if ($stored) {
                $proofUrls[] = $stored;
            }
        }
        if ($request->hasFile('proof')) {
            $singleProof = $this->finance->storeUpload($request->file('proof'), 'sbp');
            if ($singleProof) {
                array_unshift($proofUrls, $singleProof);
            }
        }
        $proofUrls = array_slice(array_values(array_unique($proofUrls)), 0, 5);
        $validated['proof_urls'] = $proofUrls;
        $validated['proof_url'] = $proofUrls[0] ?? null;
        $payment = $this->phase3->recordSubcontractPayment($subcontract, $validated, $user->id);

        ActivityLog::record(
            action: 'construction_subcontract_payment',
            description: "{$user->name} membayar termin subkon {$payment->ref_no} ({$subcontract->vendor_name}) Rp ".number_format($payment->amount, 0, ',', '.'),
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Pembayaran subkon {$payment->ref_no} berhasil dicatat & masuk Kas/Keuangan proyek.");
    }

    public function destroySubcontractPayment(
        Request $request,
        Project $project,
        ConstructionSubcontract $subcontract,
        ConstructionSubcontractPayment $payment,
    ): RedirectResponse {
        $this->authorizeProject($request, $project);
        abort_unless($subcontract->project_id === $project->id && $payment->subcontract_id === $subcontract->id, 404);

        $ref = $payment->ref_no;
        $this->phase3->deleteSubcontractPayment($payment);

        return redirect()->back()->with('success', "Pembayaran subkon {$ref} berhasil dibatalkan.");
    }

    public function storeEquipmentRental(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeProject($request, $project);

        $validated = $request->validate([
            'equipment_id' => ['nullable', 'exists:construction_equipments,id'],
            'equipment_name' => ['nullable', 'string', 'max:255'],
            'supplier_id' => ['nullable', 'exists:construction_suppliers,id'],
            'vendor_name' => ['nullable', 'string', 'max:255'],
            'account_id' => ['required_if:payment_type,cash', 'nullable', 'exists:construction_accounts,id'],
            'rental_unit' => ['required', Rule::in(array_keys(ConstructionEquipmentRental::RENTAL_UNITS))],
            'quantity' => ['required', 'numeric', 'gt:0'],
            'duration' => ['required', 'numeric', 'gt:0'],
            'unit_rate' => ['required', 'integer', 'min:0'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'payment_type' => ['required', Rule::in(['cash', 'credit'])],
            'due_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'receipt' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        $validated['receipt_url'] = $this->finance->storeUpload($request->file('receipt'), 'swa');
        $rental = $this->phase3->recordEquipmentRental($project, $validated, $user->id);

        ActivityLog::record(
            action: 'construction_equipment_rental_created',
            description: "{$user->name} mencatat sewa alat {$rental->ref_no} ({$rental->equipment_name}) Rp ".number_format($rental->total_cost, 0, ',', '.'),
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Sewa alat {$rental->ref_no} berhasil dicatat & tersinkron ke kas/hutang proyek.");
    }

    public function returnEquipmentRental(
        Request $request,
        Project $project,
        ConstructionEquipmentRental $rental,
    ): RedirectResponse {
        $this->authorizeProject($request, $project);
        abort_unless($rental->project_id === $project->id, 404);

        $validated = $request->validate([
            'returned_at' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $this->phase3->markEquipmentReturned($rental, $validated['returned_at'], $validated['notes'] ?? null);

        return redirect()->back()->with('success', "Alat {$rental->equipment_name} ({$rental->ref_no}) ditandai sudah dikembalikan.");
    }

    public function destroyEquipmentRental(
        Request $request,
        Project $project,
        ConstructionEquipmentRental $rental,
    ): RedirectResponse {
        $this->authorizeProject($request, $project);
        abort_unless($rental->project_id === $project->id, 404);

        $ref = $rental->ref_no;
        $this->phase3->deleteEquipmentRental($rental);

        return redirect()->back()->with('success', "Sewa alat {$ref} berhasil dihapus dan mutasi/hutang terkait sudah dibatalkan.");
    }

    public function exportReportPdf(Request $request, Project $project): HttpResponse
    {
        $this->authorizeProject($request, $project);

        $from = (string) ($request->query('from') ?: Carbon::today()->startOfMonth()->format('Y-m-d'));
        $to = (string) ($request->query('to') ?: Carbon::today()->endOfMonth()->format('Y-m-d'));
        $pphRate = (float) ($request->query('pph_rate', 0));
        $section = (string) ($request->query('section', 'overview'));
        $orientation = $request->query('orientation') === 'landscape' ? 'landscape' : 'portrait';
        $paper = $request->query('paper') === 'letter' ? 'letter' : 'a4';
        $customName = Str::slug((string) $request->query('filename', ''));
        $filename = ($customName !== '' ? $customName : 'Laporan-'.Str::slug($project->resolvedProjectCode().'-'.$section)).'.pdf';

        $report = $this->phase3->buildProjectReportData($project, $from, $to, $pphRate);
        $office = OfficeSetting::current();
        $logoDataUri = $this->resolveDataUri($office->company_logo_url ?: '/rim-projects-logo.png');
        $stampDataUri = $this->resolveBrandAssetDataUri('rim-stamp.png');
        $signatureDataUri = $this->resolveBrandAssetDataUri('rim-signature.png');

        $pdf = Pdf::loadView('construction.project-report-pdf', [
            'project' => $project,
            'report' => $report,
            'section' => $section,
            'office' => $office,
            'logoDataUri' => $logoDataUri,
            'stampDataUri' => $stampDataUri,
            'signatureDataUri' => $signatureDataUri,
        ])->setPaper($paper, $orientation);

        return $request->boolean('inline')
            ? $pdf->stream($filename)
            : $pdf->download($filename);
    }

    public function exportReportCsv(Request $request, Project $project): StreamedResponse
    {
        $this->authorizeProject($request, $project);

        $from = (string) ($request->query('from') ?: Carbon::today()->startOfMonth()->format('Y-m-d'));
        $to = (string) ($request->query('to') ?: Carbon::today()->endOfMonth()->format('Y-m-d'));
        $pphRate = (float) ($request->query('pph_rate', 0));
        $section = (string) ($request->query('section', 'pnl'));
        $customName = Str::slug((string) $request->query('filename', ''));
        $filename = ($customName !== '' ? $customName : 'Laporan-'.Str::slug($project->resolvedProjectCode().'-'.$section)).'.csv';

        $report = $this->phase3->buildProjectReportData($project, $from, $to, $pphRate);

        return response()->streamDownload(function () use ($report, $section): void {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }
            fwrite($out, "\xEF\xBB\xBF");

            if ($section === 'purchases') {
                fputcsv($out, ['Tanggal', 'No. Invoice', 'Supplier', 'Subtotal', 'Diskon', 'PPN', 'Total', 'Terbayar', 'Sisa', 'Metode', 'Status']);
                foreach ($report['slices']['purchases'] as $r) {
                    fputcsv($out, [
                        $r['date'],
                        $r['invoice_number'] ?? '-',
                        $r['supplier_name'],
                        $r['subtotal'] ?? $r['total_amount'],
                        $r['discount_amount'] ?? 0,
                        $r['tax_amount'] ?? 0,
                        $r['total_amount'],
                        $r['paid_amount'] ?? ($r['payment_type'] === 'cash' ? $r['total_amount'] : 0),
                        $r['remaining_amount'] ?? 0,
                        $r['account_name'] ?? $r['payment_type'],
                        $r['status_label'] ?? ($r['payment_type'] === 'cash' ? 'Paid' : 'Unpaid'),
                    ]);
                }
            } elseif ($section === 'attendance') {
                fputcsv($out, ['Kode', 'Nama Pekerja', 'Jabatan', 'Hadir', 'Izin', 'Sakit', 'Alpa', 'Total Hari', 'Lembur (Jam)', 'Total Gaji']);
                foreach ($report['slices']['attendance'] as $r) {
                    fputcsv($out, [
                        $r['worker_code'],
                        $r['worker_name'],
                        $r['role_label'] ?? '-',
                        $r['h'],
                        $r['i'],
                        $r['s'],
                        $r['a'],
                        $r['total_days'] ?? ($r['h'] + $r['i'] + $r['s'] + $r['a']),
                        $r['overtime_hours'],
                        $r['total_wage'],
                    ]);
                }
            } elseif ($section === 'payroll') {
                $items = $report['slices']['payroll_items'] ?? [];
                if (! empty($items)) {
                    fputcsv($out, ['Periode', 'Pekerja', 'Jabatan', 'PTKP', 'Tipe', 'Gaji Bruto', 'Potongan Kasbon', 'Gaji Bersih', 'Status', 'Dibayar']);
                    foreach ($items as $r) {
                        fputcsv($out, [
                            $r['period_end_formatted'],
                            $r['worker_name'],
                            $r['role_label'],
                            $r['ptkp_status'],
                            $r['cycle_label'],
                            $r['gross_wage'],
                            $r['kasbon_deduction'],
                            $r['net_wage'],
                            $r['status_label'],
                            $r['payment_date_formatted'],
                        ]);
                    }
                } else {
                    fputcsv($out, ['Ref', 'Tanggal Bayar', 'Periode', 'Kotor', 'Pot. Kasbon', 'Neto Dibayar']);
                    foreach ($report['slices']['payrolls'] as $r) {
                        fputcsv($out, [$r['ref_no'], $r['date'], $r['period'], $r['gross_total'], $r['kasbon_deduction_total'], $r['net_paid_total']]);
                    }
                }
            } elseif ($section === 'payments') {
                fputcsv($out, ['Tanggal', 'Klien', 'Kategori', 'Milestone', 'Jumlah', 'Metode', 'Referensi']);
                foreach ($report['slices']['payments'] as $r) {
                    fputcsv($out, [
                        $r['date'],
                        $r['client_name'] ?? '-',
                        $r['category_label'] ?? 'Termin',
                        $r['term_name'],
                        $r['amount'],
                        $r['account_name'],
                        $r['reference_number'] ?? '-',
                    ]);
                }
            } elseif ($section === 'subcontracts') {
                fputcsv($out, ['SPK', 'Subkontraktor', 'Lingkup', 'Mulai', 'Selesai', 'Nilai Kontrak', 'Terbayar (Periode)', 'Sisa Hutang', 'Retensi', 'Progress %', 'Status']);
                foreach ($report['slices']['subcontracts'] as $r) {
                    fputcsv($out, [
                        $r['ref_no'],
                        $r['vendor_name'],
                        $r['scope_title'],
                        $r['start_date'] ?? '-',
                        $r['end_date'] ?? '-',
                        $r['contract_value'],
                        $r['paid_in_period'] ?? 0,
                        $r['remaining_amount'],
                        $r['retention_amount'] ?? 0,
                        $r['progress_percent'],
                        $r['status_label'] ?? $r['status'],
                    ]);
                }
            } elseif ($section === 'equipment') {
                fputcsv($out, ['Ref', 'Alat', 'Vendor', 'Qty', 'Tarif', 'Mulai', 'Selesai', 'Estimasi', 'Dibayar (Periode)', 'Sisa Tagihan', 'Status']);
                foreach ($report['slices']['equipments'] as $r) {
                    fputcsv($out, [
                        $r['ref_no'],
                        $r['equipment_name'],
                        $r['vendor_name'],
                        $r['quantity'] ?? 1,
                        $r['unit_rate'] ?? $r['total_cost'],
                        $r['start_date'] ?? '-',
                        $r['end_date'] ?? '-',
                        $r['total_cost'],
                        $r['paid_in_period'] ?? 0,
                        $r['remaining_amount'] ?? 0,
                        $r['status_label'] ?? $r['status'],
                    ]);
                }
            } else {
                fputcsv($out, ['Keterangan', 'Periode Ini', 'Periode Lalu', 'Perubahan (%)']);
                $rows = [
                    ['Total Pendapatan', 'total_revenue'],
                    ['Pembelian Material', 'pembelian_material'],
                    ['Gaji & Upah', 'gaji_upah'],
                    ['Subkontraktor', 'subkon'],
                    ['Sewa Alat', 'sewa_alat'],
                    ['Operasional & Lainnya', 'operasional'],
                    ['PPh 4(2) Final', 'pph_final'],
                    ['Total Biaya', 'total_expenses'],
                    ['Laba / Rugi Bersih', 'net_profit'],
                ];
                foreach ($rows as [$label, $key]) {
                    fputcsv($out, [
                        $label,
                        $report['current'][$key],
                        $report['previous'][$key],
                        $report['deltas'][$key] ?? '',
                    ]);
                }
            }

            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function importProjectMaterials(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeProject($request, $project);

        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:10240'],
        ]);

        $uploadedFile = $validated['file'];
        $result = $this->holsiteImport->importProjectMaterialRecap($project, (string) $uploadedFile->getRealPath());

        if ($result['imported'] === 0) {
            return redirect()->back()->with(
                'error',
                'Tidak ada baris material valid yang dapat diimpor. Pastikan CSV memiliki kolom: Kode, Material, Kategori, Volume, Satuan, Harga Rata-Rata, dan Total Nilai.'
            );
        }

        ActivityLog::record(
            action: 'construction_materials_imported',
            description: "{$user->name} mengimpor {$result['imported']} item rekap material proyek {$project->resolvedProjectCode()} dari CSV.",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with(
            'success',
            "Berhasil mengimpor {$result['imported']} item material proyek dari CSV."
        );
    }

    public function updateProjectMaterialImport(
        Request $request,
        Project $project,
        ConstructionProjectMaterialImport $materialImport,
    ): RedirectResponse {
        $user = $this->authorizeProject($request, $project);
        abort_unless($materialImport->project_id === $project->id, 404);

        $validated = $request->validate([
            'code' => ['nullable', 'string', 'max:40'],
            'name' => ['required', 'string', 'max:255'],
            'category' => ['required', 'string', 'max:120'],
            'unit' => ['required', 'string', 'max:40'],
            'quantity' => ['required', 'numeric', 'min:0.01'],
            'total_value' => ['required', 'integer', 'min:0'],
            'purchase_date' => ['nullable', 'date'],
        ]);

        $qty = round((float) $validated['quantity'], 2);
        $totalValue = (int) $validated['total_value'];
        $avgPrice = $qty > 0 ? (int) round($totalValue / $qty) : 0;
        $code = trim((string) ($validated['code'] ?? ''));

        $oldCategory = $materialImport->category;
        $materialImport->update([
            'code' => $code !== '' ? $code : $materialImport->code,
            'name' => trim($validated['name']),
            'category' => trim($validated['category']),
            'unit' => trim($validated['unit']),
            'quantity' => $qty,
            'avg_unit_price' => $avgPrice,
            'total_value' => $totalValue,
            'purchase_date' => $validated['purchase_date'] ?: null,
        ]);

        if ($materialImport->material_id && $oldCategory !== $materialImport->category) {
            ConstructionMaterial::query()
                ->whereKey($materialImport->material_id)
                ->update(['category' => $materialImport->category]);
        }

        ActivityLog::record(
            action: 'construction_material_import_updated',
            description: "{$user->name} memperbarui item material {$materialImport->name} pada proyek {$project->resolvedProjectCode()}.",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Item material {$materialImport->name} berhasil diperbarui.");
    }

    public function updateProjectMaterialCategory(Request $request, Project $project): RedirectResponse
    {
        $this->authorizeProject($request, $project);

        $validated = $request->validate([
            'material_id' => ['nullable', 'integer'],
            'name' => ['required', 'string', 'max:255'],
            'unit' => ['required', 'string', 'max:40'],
            'category' => ['required', 'string', 'max:120'],
        ]);

        $category = trim($validated['category']);
        $unitLower = mb_strtolower(trim($validated['unit']));
        $materialId = isset($validated['material_id']) ? (int) $validated['material_id'] : null;

        $query = ConstructionPurchaseItem::query()
            ->whereHas('purchase', fn ($q) => $q->where('project_id', $project->id))
            ->whereRaw('LOWER(TRIM(unit)) = ?', [$unitLower]);

        if ($materialId) {
            $query->where('material_id', $materialId);
        } else {
            $query->whereRaw('LOWER(TRIM(material_name)) = ?', [mb_strtolower(trim($validated['name']))]);
        }

        $query->update(['category' => $category]);

        if ($materialId) {
            ConstructionMaterial::query()
                ->whereKey($materialId)
                ->update(['category' => $category]);
        }

        return redirect()->back()->with('success', "Kategori material {$validated['name']} berhasil diperbarui.");
    }

    /**
     * Store a physical stock opname count scoped directly to a construction project.
     */
    public function storeMaterialOpname(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeProject($request, $project);

        $validated = $request->validate([
            'material_id' => ['nullable', 'exists:construction_materials,id'],
            'material_name' => ['required', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:100'],
            'unit' => ['required', 'string', 'max:32'],
            'movement_date' => ['required', 'date'],
            'system_qty' => ['required', 'numeric', 'min:0'],
            'actual_qty' => ['required', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $date = Carbon::parse((string) $validated['movement_date']);
        $systemQty = round((float) $validated['system_qty'], 2);
        $actualQty = round((float) $validated['actual_qty'], 2);
        $delta = round($actualQty - $systemQty, 2);

        $movement = ConstructionMaterialMovement::query()->create([
            'ref_no' => $this->finance->nextMonthlyRef('construction_material_movements', 'OPN', $date),
            'movement_type' => ConstructionMaterialMovement::TYPE_OPNAME,
            'movement_date' => $date->format('Y-m-d'),
            'material_id' => ! empty($validated['material_id']) ? (int) $validated['material_id'] : null,
            'material_name' => trim((string) $validated['material_name']),
            'category' => ! empty($validated['category']) ? trim((string) $validated['category']) : 'Material',
            'unit' => trim((string) $validated['unit']) ?: 'Pcs',
            'from_project_id' => null,
            'to_project_id' => $project->id,
            'system_qty' => $systemQty,
            'actual_qty' => $actualQty,
            'qty_delta' => $delta,
            'notes' => ! empty($validated['notes']) ? trim((string) $validated['notes']) : null,
            'created_by' => $user->id,
        ]);

        ActivityLog::record(
            action: 'construction_material_opname',
            description: "{$user->name} mencatat Stok Opname {$movement->ref_no} pada proyek {$project->resolvedProjectCode()}: {$movement->material_name} (sistem {$systemQty} → fisik {$actualQty} {$movement->unit})",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Stok Opname {$movement->ref_no} berhasil disimpan.");
    }

    /**
     * Transfer remaining material stock from a construction project to Gudang Kantor (or another project).
     */
    public function storeMaterialTransfer(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeProject($request, $project);

        $validated = $request->validate([
            'to_project_id' => ['nullable', 'exists:projects,id'],
            'material_id' => ['nullable', 'exists:construction_materials,id'],
            'material_name' => ['required', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:100'],
            'unit' => ['required', 'string', 'max:32'],
            'movement_date' => ['required', 'date'],
            'quantity' => ['required', 'numeric', 'gt:0'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $toId = ! empty($validated['to_project_id']) ? (int) $validated['to_project_id'] : null;

        if ($toId === $project->id) {
            return redirect()->back()->withErrors([
                'to_project_id' => 'Lokasi tujuan tidak boleh sama dengan proyek asal.',
            ]);
        }

        $date = Carbon::parse((string) $validated['movement_date']);
        $qty = round((float) $validated['quantity'], 2);

        $movement = ConstructionMaterialMovement::query()->create([
            'ref_no' => $this->finance->nextMonthlyRef('construction_material_movements', 'TRF', $date),
            'movement_type' => ConstructionMaterialMovement::TYPE_TRANSFER,
            'movement_date' => $date->format('Y-m-d'),
            'material_id' => ! empty($validated['material_id']) ? (int) $validated['material_id'] : null,
            'material_name' => trim((string) $validated['material_name']),
            'category' => ! empty($validated['category']) ? trim((string) $validated['category']) : 'Material',
            'unit' => trim((string) $validated['unit']) ?: 'Pcs',
            'from_project_id' => $project->id,
            'to_project_id' => $toId,
            'system_qty' => 0,
            'actual_qty' => $qty,
            'qty_delta' => $qty,
            'notes' => ! empty($validated['notes']) ? trim((string) $validated['notes']) : null,
            'created_by' => $user->id,
        ]);

        $targetLabel = 'Gudang Kantor';
        if ($toId !== null) {
            $targetProject = Project::query()->find($toId);
            if ($targetProject) {
                $targetLabel = $targetProject->resolvedProjectCode().' · '.$targetProject->name;
            }
        }

        ActivityLog::record(
            action: 'construction_material_transfer',
            description: "{$user->name} menarik sisa material {$movement->ref_no} dari {$project->resolvedProjectCode()} ke {$targetLabel}: {$movement->material_name} ({$qty} {$movement->unit})",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Sisa material berhasil ditarik ke {$targetLabel} ({$movement->ref_no}).");
    }

    /**
     * Delete a stock opname or transfer movement belonging to the project.
     */
    public function destroyMaterialMovement(Request $request, Project $project, ConstructionMaterialMovement $movement): RedirectResponse
    {
        $user = $this->authorizeProject($request, $project);
        abort_unless($movement->to_project_id === $project->id || $movement->from_project_id === $project->id, 404);

        $ref = $movement->ref_no;
        $movement->delete();

        ActivityLog::record(
            action: 'construction_material_movement_deleted',
            description: "{$user->name} menghapus mutasi stok {$ref} pada proyek {$project->resolvedProjectCode()}.",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Mutasi stok {$ref} berhasil dihapus.");
    }

    public function exportMaterialsPdf(Request $request, Project $project): HttpResponse
    {
        $this->authorizeProject($request, $project);

        $category = $request->query('category');
        $search = $request->query('search');
        $orientation = $request->query('orientation') === 'portrait' ? 'portrait' : 'landscape';
        $paperQuery = strtolower((string) $request->query('paper', 'a4'));
        $paper = in_array($paperQuery, ['a4', 'letter', 'legal'], true) ? $paperQuery : 'a4';
        $customName = Str::slug((string) $request->query('filename', ''));
        $projectCode = $project->resolvedProjectCode();
        $filename = ($customName !== '' ? $customName : 'rekap-material-'.Str::slug($projectCode)).'.pdf';

        $inventory = $this->finance->computeProjectMaterialInventory($project);
        $items = $this->filterMaterialInventoryItems(
            $inventory['items'],
            is_string($category) ? $category : null,
            is_string($search) ? $search : null,
        );

        $totalValue = array_sum(array_map(fn (array $it): int => (int) ($it['total_value'] ?? 0), $items));
        $totalVolume = round(array_sum(array_map(fn (array $it): float => (float) ($it['total_quantity'] ?? 0), $items)), 2);

        $office = OfficeSetting::current();
        $logoDataUri = $this->resolveDataUri($office->company_logo_url ?: '/rim-projects-logo.png');

        $pdf = Pdf::loadView('construction.project-materials-pdf', [
            'project' => $project,
            'projectCode' => $projectCode,
            'items' => $items,
            'categoryFilter' => is_string($category) && $category !== 'all' ? $category : null,
            'searchFilter' => is_string($search) && trim($search) !== '' ? trim($search) : null,
            'totalValue' => $totalValue,
            'totalVolume' => $totalVolume,
            'logoDataUri' => $logoDataUri,
        ])
            ->setPaper($paper, $orientation)
            ->setOption('isPhpEnabled', true);

        return $request->boolean('inline')
            ? $pdf->stream($filename)
            : $pdf->download($filename);
    }

    public function exportMaterialsCsv(Request $request, Project $project): StreamedResponse
    {
        $this->authorizeProject($request, $project);

        $category = $request->query('category');
        $search = $request->query('search');
        $customName = Str::slug((string) $request->query('filename', ''));
        $projectCode = $project->resolvedProjectCode();
        $filename = ($customName !== '' ? $customName : 'rekap-material-'.Str::slug($projectCode)).'.csv';

        $inventory = $this->finance->computeProjectMaterialInventory($project);
        $items = $this->filterMaterialInventoryItems(
            $inventory['items'],
            is_string($category) ? $category : null,
            is_string($search) ? $search : null,
        );

        return response()->streamDownload(function () use ($items): void {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }
            fwrite($out, "\xEF\xBB\xBF");

            fputcsv($out, ['Kode', 'Material', 'Kategori', 'Tanggal Pembelian', 'Volume', 'Satuan', 'Harga Rata-Rata', 'Total Nilai']);
            foreach ($items as $it) {
                fputcsv($out, [
                    $it['code'] ?? 'CUSTOM',
                    $it['name'] ?? '',
                    $it['category'] ?? 'Lainnya',
                    $it['last_purchase_date_formatted'] ?? ($it['last_purchase_date'] ?? '-'),
                    $it['total_quantity'] ?? 0,
                    $it['unit'] ?? '',
                    $it['avg_unit_price'] ?? 0,
                    $it['total_value'] ?? 0,
                ]);
            }

            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /**
     * Filter material inventory items by category and search term.
     *
     * @param  list<array<string, mixed>>  $items
     * @return list<array<string, mixed>>
     */
    private function filterMaterialInventoryItems(array $items, ?string $category, ?string $search): array
    {
        $catFilter = trim((string) $category);
        $q = mb_strtolower(trim((string) $search));

        return array_values(array_filter($items, function (array $it) use ($catFilter, $q): bool {
            if ($catFilter !== '' && $catFilter !== 'all' && ($it['category'] ?? '') !== $catFilter) {
                return false;
            }
            if ($q !== '') {
                $hay = mb_strtolower(
                    ($it['name'] ?? '').' '.
                    ($it['code'] ?? '').' '.
                    ($it['category'] ?? '').' '.
                    ($it['unit'] ?? '').' '.
                    ($it['last_purchase_date_formatted'] ?? '')
                );
                if (! str_contains($hay, $q)) {
                    return false;
                }
            }

            return true;
        }));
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
