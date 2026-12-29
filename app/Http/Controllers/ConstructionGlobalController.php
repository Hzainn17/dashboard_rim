<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Attendance;
use App\Models\ConstructionClientPayment;
use App\Models\ConstructionDailyReport;
use App\Models\ConstructionDebt;
use App\Models\ConstructionEquipment;
use App\Models\ConstructionEquipmentRental;
use App\Models\ConstructionMaterial;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionPurchaseItem;
use App\Models\ConstructionSubcontract;
use App\Models\ConstructionTransaction;
use App\Models\ConstructionWagePayroll;
use App\Models\ConstructionWorker;
use App\Models\ConstructionWorkerAdvance;
use App\Models\Employee;
use App\Models\OfficeSetting;
use App\Models\Project;
use App\Models\User;
use App\Services\ConstructionFinanceService;
use App\Services\ConstructionPhase2Service;
use App\Services\HolsiteCsvImportService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ConstructionGlobalController extends Controller
{
    public function __construct(
        public ConstructionFinanceService $finance,
        public HolsiteCsvImportService $holsiteImporter,
    ) {}

    /**
     * Authorize access to global RIM Konstruksi modules (Super Admin & Admin only).
     */
    private function authorizeWorkspace(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User && $user->isAdmin(), 403);

        return $user;
    }

    /**
     * Query all field/construction projects.
     *
     * @return Collection<int, Project>
     */
    private function accessibleFieldProjects(): Collection
    {
        return Project::query()
            ->with(['constructionClientTerms.payments'])
            ->whereIn('project_type', Project::FIELD_TYPES)
            ->orderByRaw("CASE WHEN status = 'ongoing' THEN 0 WHEN status = 'review' THEN 1 WHEN status = 'retention' THEN 2 WHEN status = 'planning' THEN 3 WHEN status = 'done_unpaid' THEN 4 WHEN status = 'on_hold' THEN 5 ELSE 6 END")
            ->orderByDesc('updated_at')
            ->get();
    }

    /**
     * Parse report date range & PPh Final 4(2) rate from query string.
     *
     * @return array{start_date: string, end_date: string, start: Carbon, end: Carbon, pph_rate: float}
     */
    private function parseReportFilters(Request $request): array
    {
        $today = Carbon::today();
        $defaultStart = $today->copy()->startOfYear()->format('Y-m-d');
        $defaultEnd = $today->format('Y-m-d');

        $startRaw = (string) $request->query('start_date', $defaultStart);
        $endRaw = (string) $request->query('end_date', $defaultEnd);

        try {
            $start = Carbon::parse($startRaw)->startOfDay();
        } catch (\Throwable) {
            $start = Carbon::parse($defaultStart)->startOfDay();
        }

        try {
            $end = Carbon::parse($endRaw)->endOfDay();
        } catch (\Throwable) {
            $end = Carbon::parse($defaultEnd)->endOfDay();
        }

        if ($start->gt($end)) {
            $tmp = $start->copy();
            $start = $end->copy()->startOfDay();
            $end = $tmp->endOfDay();
        }

        $allowedRates = [0.0, 1.75, 2.0, 2.65, 3.0, 4.0];
        $pphRate = (float) $request->query('pph_rate', 0.0);
        if (! in_array($pphRate, $allowedRates, true)) {
            $pphRate = 0.0;
        }

        return [
            'start_date' => $start->format('Y-m-d'),
            'end_date' => $end->format('Y-m-d'),
            'start' => $start,
            'end' => $end,
            'pph_rate' => $pphRate,
        ];
    }

    /**
     * Display the Perusahaan / Kantor Hub launcher (Holsite /kantor parity).
     */
    public function office(Request $request): Response
    {
        $this->authorizeWorkspace($request);

        return Inertia::render('Construction/Office/Index');
    }

    /**
     * Display the Holsite CSV Data Migration wizard (/konstruksi/kantor/migrasi-data).
     */
    public function officeMigration(Request $request): Response
    {
        $this->authorizeWorkspace($request);
        $projects = $this->accessibleFieldProjects();
        $balances = $this->finance->computeAccountBalances();

        return Inertia::render('Construction/Office/Migration', [
            'projects' => $projects->map(fn (Project $p): array => [
                'id' => $p->id,
                'code' => $p->resolvedProjectCode(),
                'name' => $p->name,
                'client_name' => $p->client_name,
                'status' => $p->status,
                'estimated_budget' => (int) ($p->estimated_budget ?? 0),
                'retention_percent' => (float) ($p->retention_percent ?? 0),
                'terms' => $p->constructionClientTerms->map(fn ($t): array => [
                    'name' => $t->name,
                    'percentage' => (float) $t->percentage,
                    'amount' => (int) $t->amount,
                    'target_date' => $t->target_date?->format('Y-m-d') ?? '',
                ])->values()->all(),
            ])->values()->all(),
            'accounts' => collect($balances['accounts'] ?? [])->map(fn (array $a): array => [
                'id' => $a['id'],
                'code' => $a['code'],
                'name' => $a['name'],
                'account_type' => $a['account_type'],
                'balance' => (int) $a['balance'],
            ])->values()->all(),
            'migrationSummary' => $request->session()->get('migration_summary'),
        ]);
    }

    /**
     * Process Holsite CSV uploads & optional contract updates for a target project.
     */
    public function storeOfficeMigration(Request $request): RedirectResponse
    {
        $user = $this->authorizeWorkspace($request);

        $validated = $request->validate([
            'project_id' => ['required', 'exists:projects,id'],
            'default_account_id' => ['nullable', 'exists:construction_accounts,id'],
            'estimated_budget' => ['nullable', 'integer', 'min:0'],
            'retention_percent' => ['nullable', 'numeric', 'min:0', 'max:50'],
            'terms' => ['nullable', 'array'],
            'terms.*.name' => ['required_with:terms', 'string', 'max:120'],
            'terms.*.percentage' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'terms.*.amount' => ['required_with:terms', 'integer', 'min:0'],
            'terms.*.target_date' => ['nullable', 'date'],
            'pembayaran_csv' => ['nullable', 'file', 'mimes:csv,txt', 'max:10240'],
            'pembelian_csv' => ['nullable', 'file', 'mimes:csv,txt', 'max:10240'],
            'absensi_csv' => ['nullable', 'file', 'mimes:csv,txt', 'max:10240'],
            'payroll_csv' => ['nullable', 'file', 'mimes:csv,txt', 'max:10240'],
            'subkontraktor_csv' => ['nullable', 'file', 'mimes:csv,txt', 'max:10240'],
            'material_csv' => ['nullable', 'file', 'mimes:csv,txt', 'max:10240'],
        ]);

        $project = Project::query()->findOrFail((int) $validated['project_id']);
        abort_unless($project->hasFieldSite(), 404);

        $files = array_filter([
            'pembayaran' => $request->file('pembayaran_csv')?->getRealPath() ?: null,
            'pembelian' => $request->file('pembelian_csv')?->getRealPath() ?: null,
            'absensi' => $request->file('absensi_csv')?->getRealPath() ?: null,
            'payroll' => $request->file('payroll_csv')?->getRealPath() ?: null,
            'subkontraktor' => $request->file('subkontraktor_csv')?->getRealPath() ?: null,
            'material' => $request->file('material_csv')?->getRealPath() ?: null,
        ]);

        $hasContractUpdate = (! empty($validated['estimated_budget']) && (int) $validated['estimated_budget'] > 0)
            || ! empty($validated['terms']);

        if ($files === [] && ! $hasContractUpdate) {
            return redirect()->back()->with('error', 'Unggah minimal 1 file CSV Holsite atau ubah pengaturan kontrak terlebih dahulu.');
        }

        $summary = $this->holsiteImporter->importForProject(
            $project,
            $files,
            [
                'default_account_id' => $validated['default_account_id'] ?? null,
                'estimated_budget' => $validated['estimated_budget'] ?? null,
                'retention_percent' => $validated['retention_percent'] ?? null,
                'terms' => $validated['terms'] ?? [],
            ],
            $user->id,
        );

        ActivityLog::record(
            action: 'construction_holsite_migration',
            description: "{$user->name} menjalankan migrasi CSV Holsite ke proyek {$project->name} ({$project->resolvedProjectCode()})",
            reference: $project,
            user: $user,
        );

        return redirect()
            ->route('construction.office.migration')
            ->with('success', "Migrasi data Holsite ke proyek {$project->name} selesai.")
            ->with('migration_summary', $summary);
    }

    /**
     * Dedicated company-wide Client Payments page (/konstruksi/kantor/pembayaran-klien).
     */
    public function officeClientPayments(Request $request): Response
    {
        $this->authorizeWorkspace($request);
        $accountBalances = $this->finance->computeAccountBalances();
        $projectVirtualBalances = $accountBalances['project_virtual_balances'];
        $projects = $this->accessibleFieldProjects();

        $totalContractValue = 0;
        $totalClientPaid = 0;
        $totalClientReceivable = 0;

        $projectOptions = [];
        foreach ($projects as $project) {
            $metrics = $this->finance->computeProjectMetrics($project, $projectVirtualBalances);
            $totalContractValue += (int) $metrics['contract_value'];
            $totalClientPaid += (int) $metrics['client_paid'];
            $totalClientReceivable += (int) $metrics['client_receivable'];
            $projectOptions[] = [
                'id' => $project->id,
                'code' => $project->resolvedProjectCode(),
                'name' => $project->name,
            ];
        }

        $payments = ConstructionClientPayment::query()
            ->with(['project:id,name,project_code', 'term:id,name', 'account:id,name,code'])
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->limit(100)
            ->get()
            ->map(fn (ConstructionClientPayment $p): array => [
                'id' => $p->id,
                'ref_no' => $p->ref_no,
                'project_id' => $p->project_id,
                'project_code' => $p->project?->resolvedProjectCode() ?? '-',
                'project_name' => $p->project?->name ?? '-',
                'term_name' => $p->term?->name ?? 'Pembayaran Langsung',
                'account_name' => $p->account?->name ?? '-',
                'payment_date' => $p->payment_date?->format('Y-m-d'),
                'payment_date_formatted' => $p->payment_date?->translatedFormat('d M Y') ?? '-',
                'amount' => (int) $p->amount,
                'reference_number' => $p->reference_number,
                'receipt_url' => route('construction.projects.payments.receipt', [$p->project_id, $p->id]),
            ])
            ->values();

        return Inertia::render('Construction/Office/ClientPayments', [
            'summary' => [
                'total_contract_value' => $totalContractValue,
                'total_client_paid' => $totalClientPaid,
                'total_client_receivable' => $totalClientReceivable,
                'payments_count' => $payments->count(),
            ],
            'projects' => $projectOptions,
            'payments' => $payments,
        ]);
    }

    /**
     * Dedicated company-wide Equipment Inventory & Rental Log page (/konstruksi/kantor/inventaris-alat).
     */
    public function officeEquipment(Request $request): Response
    {
        $this->authorizeWorkspace($request);
        $today = Carbon::today();

        $masterEquipments = ConstructionEquipment::query()
            ->withCount('rentals')
            ->orderBy('code')
            ->get()
            ->map(fn (ConstructionEquipment $eq): array => [
                'id' => $eq->id,
                'code' => $eq->code,
                'name' => $eq->name,
                'category' => $eq->category ?: 'Lainnya',
                'unit' => $eq->unit ?: 'unit',
                'ownership_type' => $eq->ownership_type ?: 'rental',
                'ownership_label' => ConstructionEquipment::OWNERSHIP_TYPES[$eq->ownership_type] ?? ($eq->ownership_type ?: '-'),
                'default_daily_rate' => (int) $eq->default_daily_rate,
                'rentals_count' => (int) $eq->rentals_count,
                'is_active' => (bool) $eq->is_active,
            ])
            ->values();

        $rentalsRaw = ConstructionEquipmentRental::query()
            ->with(['project:id,name,project_code'])
            ->orderByRaw("CASE WHEN status = 'active' THEN 0 WHEN status = 'returned' THEN 1 ELSE 2 END")
            ->orderBy('end_date')
            ->limit(100)
            ->get();

        $activeRentals = $rentalsRaw->where('status', 'active');
        $overdueCount = $activeRentals->filter(
            fn (ConstructionEquipmentRental $r): bool => $r->end_date !== null && $r->end_date->lt($today)
        )->count();

        $rentals = $rentalsRaw->map(fn (ConstructionEquipmentRental $r): array => [
            'id' => $r->id,
            'ref_no' => $r->ref_no,
            'project_id' => $r->project_id,
            'project_code' => $r->project?->resolvedProjectCode() ?? '-',
            'project_name' => $r->project?->name ?? '-',
            'equipment_name' => $r->equipment_name,
            'vendor_name' => $r->vendor_name ?: '-',
            'quantity' => (float) $r->quantity,
            'duration' => (float) $r->duration,
            'rental_unit_label' => ConstructionEquipmentRental::RENTAL_UNITS[$r->rental_unit] ?? $r->rental_unit,
            'total_cost' => (int) $r->total_cost,
            'start_date_formatted' => $r->start_date?->translatedFormat('d M Y') ?? '-',
            'end_date_formatted' => $r->end_date?->translatedFormat('d M Y') ?? '-',
            'is_overdue' => $r->status === 'active' && $r->end_date !== null && $r->end_date->lt($today),
            'status' => $r->status,
            'status_label' => ConstructionEquipmentRental::STATUSES[$r->status] ?? $r->status,
        ])->values();

        return Inertia::render('Construction/Office/Equipment', [
            'summary' => [
                'master_count' => $masterEquipments->count(),
                'owned_count' => $masterEquipments->where('ownership_type', 'owned')->count(),
                'active_rentals_count' => $activeRentals->count(),
                'overdue_rentals_count' => $overdueCount,
                'active_total_cost' => (int) $activeRentals->sum('total_cost'),
            ],
            'equipments' => $masterEquipments,
            'rentals' => $rentals,
        ]);
    }

    /**
     * Dedicated company-wide Material Stock & Office Warehouse Receipts page (/konstruksi/kantor/stok-material).
     */
    public function officeMaterials(Request $request): Response
    {
        $this->authorizeWorkspace($request);

        $officeItems = ConstructionPurchaseItem::query()
            ->whereHas('purchase', fn ($q) => $q->whereNull('project_id'))
            ->with(['purchase:id,ref_no,purchase_date,supplier_name', 'material:id,code'])
            ->get();

        $aggregatedStock = $officeItems
            ->groupBy(fn (ConstructionPurchaseItem $i): string => mb_strtolower(trim($i->material_name)).'|'.mb_strtolower(trim($i->unit ?: 'pcs')))
            ->map(function (Collection $group): array {
                /** @var ConstructionPurchaseItem $first */
                $first = $group->first();
                $totalQty = (float) $group->sum('quantity');
                $totalSpend = (int) $group->sum('total_price');
                $lastPurchase = $group
                    ->map(fn (ConstructionPurchaseItem $i) => $i->purchase?->purchase_date)
                    ->filter()
                    ->sortDesc()
                    ->first();

                return [
                    'material_name' => $first->material_name,
                    'material_code' => $first->material?->code ?? '-',
                    'category' => $first->category ?: 'Umum',
                    'unit' => $first->unit ?: 'pcs',
                    'total_qty' => $totalQty,
                    'avg_unit_price' => $totalQty > 0 ? (int) round($totalSpend / $totalQty) : 0,
                    'total_spend' => $totalSpend,
                    'receipts_count' => $group->pluck('purchase_id')->unique()->count(),
                    'last_purchase_formatted' => $lastPurchase?->translatedFormat('d M Y') ?? '-',
                ];
            })
            ->sortByDesc('total_spend')
            ->values();

        $officeReceipts = ConstructionPurchase::query()
            ->whereNull('project_id')
            ->withCount('items')
            ->orderByDesc('purchase_date')
            ->orderByDesc('id')
            ->limit(50)
            ->get()
            ->map(fn (ConstructionPurchase $p): array => [
                'id' => $p->id,
                'ref_no' => $p->ref_no,
                'purchase_date_formatted' => $p->purchase_date?->translatedFormat('d M Y') ?? '-',
                'supplier_name' => $p->supplier_name ?: 'Supplier Umum',
                'invoice_number' => $p->invoice_number ?: '-',
                'payment_type' => $p->payment_type,
                'items_count' => (int) $p->items_count,
                'total_amount' => (int) $p->total_amount,
            ])
            ->values();

        $masterMaterials = ConstructionMaterial::query()
            ->orderBy('code')
            ->get()
            ->map(fn (ConstructionMaterial $m): array => [
                'id' => $m->id,
                'code' => $m->code,
                'name' => $m->name,
                'category' => $m->category ?: 'Umum',
                'unit' => $m->unit ?: 'pcs',
                'default_price' => (int) $m->default_price,
                'is_active' => (bool) $m->is_active,
            ])
            ->values();

        $projectSpendTotal = (int) ConstructionPurchase::query()
            ->whereNotNull('project_id')
            ->sum('total_amount');

        return Inertia::render('Construction/Office/Materials', [
            'summary' => [
                'office_spend_total' => (int) $officeReceipts->sum('total_amount'),
                'office_item_types' => $aggregatedStock->count(),
                'project_spend_total' => $projectSpendTotal,
                'master_materials_count' => $masterMaterials->count(),
            ],
            'officeStock' => $aggregatedStock,
            'officeReceipts' => $officeReceipts,
            'masterMaterials' => $masterMaterials,
        ]);
    }

    /**
     * Dedicated company-wide LHP (Daily Reports) page (/konstruksi/kantor/lhp).
     */
    public function officeDailyReports(Request $request, ConstructionPhase2Service $phase2): Response
    {
        $this->authorizeWorkspace($request);

        $dailyReportsRaw = ConstructionDailyReport::query()
            ->with([
                'project:id,name,project_code,client_name,location,progress_percent',
                'creator:id,name',
            ])
            ->orderByDesc('report_date')
            ->orderByDesc('id')
            ->limit(300)
            ->get();

        $idDaysUpper = [
            Carbon::SUNDAY => 'MINGGU',
            Carbon::MONDAY => 'SENIN',
            Carbon::TUESDAY => 'SELASA',
            Carbon::WEDNESDAY => 'RABU',
            Carbon::THURSDAY => 'KAMIS',
            Carbon::FRIDAY => 'JUMAT',
            Carbon::SATURDAY => 'SABTU',
        ];
        $idMonthsShort = [
            1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
            5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
            9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
        ];

        $reports = $dailyReportsRaw->map(function (ConstructionDailyReport $rep) use ($phase2, $idDaysUpper, $idMonthsShort): array {
            $d = $rep->report_date;
            $dStr = $d?->format('Y-m-d') ?? '';
            $snapshot = ($rep->project && $dStr !== '')
                ? $phase2->buildDailyReportAutoSnapshot($rep->project, $dStr)
                : [
                    'attendance' => [
                        'present_count' => 0,
                        'half_day_count' => 0,
                        'sick_count' => 0,
                        'permit_count' => 0,
                        'absent_count' => 0,
                        'total_workers_present' => 0,
                        'total_overtime_hours' => 0,
                        'total_wage' => 0,
                        'by_role' => [],
                    ],
                    'purchases' => [
                        'purchases_count' => 0,
                        'total_spend' => 0,
                        'items' => [],
                        'invoices' => [],
                    ],
                ];

            $shortMonth = $d ? ($idMonthsShort[(int) $d->month] ?? $d->format('M')) : '';
            $dayName = $d ? ($idDaysUpper[$d->dayOfWeek] ?? strtoupper($d->format('l'))) : '-';

            return [
                'id' => $rep->id,
                'ref_no' => $rep->ref_no,
                'project_id' => $rep->project_id,
                'project_code' => $rep->project?->resolvedProjectCode() ?? '-',
                'project_name' => $rep->project?->name ?? '-',
                'client_name' => $rep->project?->client_name ?? 'Klien',
                'project_progress_percent' => (int) ($rep->project?->progress_percent ?? 0),
                'report_date' => $dStr,
                'report_date_formatted' => $d ? $d->format('d')." {$shortMonth} ".$d->format('Y') : '-',
                'report_date_short' => $d ? $d->format('d')." {$shortMonth} ".$d->format('Y') : '-',
                'report_day_name' => $dayName,
                'weather_morning' => $rep->weather_morning ?? 'cerah',
                'weather_afternoon' => $rep->weather_afternoon ?? ($rep->weather_morning ?? 'cerah'),
                'weather_label' => ConstructionDailyReport::WEATHERS[$rep->weather_morning] ?? $rep->weather_morning ?? '-',
                'worker_count' => (int) ($snapshot['attendance']['total_workers_present'] ?? 0),
                'progress_percent' => (int) ($rep->progress_percent ?? ($rep->project?->progress_percent ?? 0)),
                'status' => $rep->status ?? 'draft',
                'work_summary' => $rep->work_summary ?? '',
                'work_items' => $rep->work_items ?? [],
                'issues' => $rep->issues,
                'tomorrow_plan' => $rep->tomorrow_plan,
                'photos' => $rep->photos ?? [],
                'creator_name' => $rep->creator?->name ?? 'Admin Konstruksi',
                'auto_snapshot' => $snapshot,
                'pdf_url' => route('construction.projects.daily-reports.pdf', [$rep->project_id, $rep->id]),
            ];
        })->values();

        $projects = $this->accessibleFieldProjects()
            ->map(fn (Project $p): array => [
                'id' => $p->id,
                'code' => $p->resolvedProjectCode(),
                'name' => $p->name,
                'client_name' => $p->client_name,
            ])
            ->values();

        return Inertia::render('Construction/Office/DailyReports', [
            'summary' => [
                'total' => $reports->count(),
                'final_count' => $reports->where('status', 'final')->count(),
                'draft_count' => $reports->where('status', 'draft')->count(),
                'projects_count' => $reports->pluck('project_id')->unique()->count(),
            ],
            'projects' => $projects,
            'reports' => $reports,
        ]);
    }

    /**
     * Generate compiled Periodic Daily Report PDF (Weekly / Monthly / Selected Dates / Multi-Project).
     */
    public function pdfPeriodicDailyReports(Request $request, ConstructionPhase2Service $phase2): HttpResponse
    {
        $this->authorizeWorkspace($request);

        $accessibleProjectIds = $this->accessibleFieldProjects()->pluck('id')->all();
        abort_if(empty($accessibleProjectIds), 404);

        $audience = $request->query('audience') === 'company' ? 'company' : 'client';
        $isClientVersion = $audience === 'client';
        $includePhotos = $request->boolean('include_photos', true);
        $periodPreset = (string) $request->query('period_preset', 'weekly');
        $statusFilter = (string) $request->query('status', 'all');

        $weekLabelOverride = mb_substr(trim((string) $request->query('week_label', '')), 0, 60);
        $preparedByName = mb_substr(trim((string) $request->query('prepared_by_name', 'Rindi Eka Putri')), 0, 100) ?: 'Rindi Eka Putri';
        $approvedByName = mb_substr(trim((string) $request->query('approved_by_name', 'Rahman Hakim')), 0, 100) ?: 'Rahman Hakim';
        $checkedByName = mb_substr(trim((string) $request->query('checked_by_name', 'Reza Hardi')), 0, 100) ?: 'Reza Hardi';

        $reportIds = collect((array) $request->query('report_ids', []))
            ->map(fn ($v): int => (int) $v)
            ->filter(fn (int $id): bool => $id > 0)
            ->unique()
            ->values()
            ->all();

        $projectIds = collect((array) $request->query('project_ids', []))
            ->map(fn ($v): int => (int) $v)
            ->filter(fn (int $id): bool => in_array($id, $accessibleProjectIds, true))
            ->unique()
            ->values()
            ->all();

        $query = ConstructionDailyReport::query()
            ->with([
                'project:id,name,project_code,client_name,location,progress_percent,start_date',
                'creator:id,name',
            ])
            ->whereIn('project_id', $accessibleProjectIds);

        if (! empty($reportIds)) {
            $query->whereIn('id', $reportIds);
        } else {
            if (! empty($projectIds)) {
                $query->whereIn('project_id', $projectIds);
            }
            if ($request->filled('date_from')) {
                $query->whereDate('report_date', '>=', (string) $request->query('date_from'));
            }
            if ($request->filled('date_to')) {
                $query->whereDate('report_date', '<=', (string) $request->query('date_to'));
            }
            if (in_array($statusFilter, ['final', 'draft'], true)) {
                $query->where('status', $statusFilter);
            }
        }

        $reports = $query
            ->orderBy('project_id')
            ->orderBy('report_date')
            ->orderBy('id')
            ->get();

        $idDaysTitle = [
            Carbon::SUNDAY => 'Minggu',
            Carbon::MONDAY => 'Senin',
            Carbon::TUESDAY => 'Selasa',
            Carbon::WEDNESDAY => 'Rabu',
            Carbon::THURSDAY => 'Kamis',
            Carbon::FRIDAY => 'Jumat',
            Carbon::SATURDAY => 'Sabtu',
        ];
        $idMonthsLong = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
        ];
        $formatIndoLong = function (?Carbon $date) use ($idMonthsLong): string {
            if (! $date) {
                return '-';
            }

            return $date->format('d').' '.($idMonthsLong[(int) $date->month] ?? $date->format('F')).' '.$date->format('Y');
        };
        $weatherLabelOf = fn (?string $key): string => match ($key) {
            'cerah' => 'Cerah',
            'berawan' => 'Mendung',
            'hujan_ringan' => 'Hujan',
            'hujan_deras' => 'Hujan Lebat',
            default => ConstructionDailyReport::WEATHERS[$key ?? ''] ?? ($key ?: '-'),
        };

        $enDaysTitle = [
            Carbon::SUNDAY => 'Sunday',
            Carbon::MONDAY => 'Monday',
            Carbon::TUESDAY => 'Tuesday',
            Carbon::WEDNESDAY => 'Wednesday',
            Carbon::THURSDAY => 'Thursday',
            Carbon::FRIDAY => 'Friday',
            Carbon::SATURDAY => 'Saturday',
        ];
        $enMonthsShort = [
            1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
            5 => 'May', 6 => 'Jun', 7 => 'Jul', 8 => 'Aug',
            9 => 'Sep', 10 => 'Oct', 11 => 'Nov', 12 => 'Dec',
        ];
        $enMonthsUpper = [
            1 => 'JANUARY', 2 => 'FEBRUARY', 3 => 'MARCH', 4 => 'APRIL',
            5 => 'MAY', 6 => 'JUNE', 7 => 'JULY', 8 => 'AUGUST',
            9 => 'SEPTEMBER', 10 => 'OCTOBER', 11 => 'NOVEMBER', 12 => 'DECEMBER',
        ];
        $enMonthsUpperShort = [
            1 => 'JAN', 2 => 'FEB', 3 => 'MAR', 4 => 'APR',
            5 => 'MAY', 6 => 'JUN', 7 => 'JUL', 8 => 'AUG',
            9 => 'SEP', 10 => 'OCT', 11 => 'NOV', 12 => 'DEC',
        ];
        $weatherLabelEnOf = fn (?string $key): string => match ($key) {
            'cerah' => 'Sunny',
            'berawan' => 'Cloudy',
            'hujan_ringan' => 'Rainy',
            'hujan_deras' => 'Heavy Rain',
            default => 'Cloudy',
        };
        $formatCoverDateRange = function (?Carbon $minDate, ?Carbon $maxDate) use ($enMonthsUpper, $enMonthsUpperShort): string {
            if (! $minDate) {
                return '-';
            }
            if (! $maxDate || $minDate->equalTo($maxDate)) {
                return $minDate->format('j').' '.($enMonthsUpper[(int) $minDate->month] ?? strtoupper($minDate->format('F'))).' '.$minDate->format('Y');
            }
            if ($minDate->year === $maxDate->year && $minDate->month === $maxDate->month) {
                return $minDate->format('j').' - '.$maxDate->format('j').' '.($enMonthsUpper[(int) $minDate->month] ?? strtoupper($minDate->format('F'))).' '.$minDate->format('Y');
            }
            if ($minDate->year === $maxDate->year) {
                return $minDate->format('d').' '.($enMonthsUpperShort[(int) $minDate->month] ?? '').' - '.$maxDate->format('d').' '.($enMonthsUpperShort[(int) $maxDate->month] ?? '').' '.$minDate->format('Y');
            }

            return $minDate->format('d').' '.($enMonthsUpperShort[(int) $minDate->month] ?? '').' '.$minDate->format('Y').' - '.$maxDate->format('d').' '.($enMonthsUpperShort[(int) $maxDate->month] ?? '').' '.$maxDate->format('Y');
        };

        $periodTitle = match ($periodPreset) {
            'monthly' => 'Laporan Progres Bulanan',
            'weekly' => 'Laporan Progres Mingguan',
            default => 'Kompilasi Laporan Harian Proyek',
        };

        $coverTitleLine1 = 'weekly';
        $coverTitleLine2 = 'daily report';

        $groups = [];
        foreach ($reports->groupBy('project_id') as $groupReports) {
            /** @var ConstructionDailyReport|null $first */
            $first = $groupReports->first();
            $proj = $first?->project;
            if (! $proj) {
                continue;
            }

            $weatherCounts = [];
            $totalWorkItems = 0;
            $totalPhotos = 0;
            $totalWorkersSum = 0;
            $totalPurchasesCount = 0;
            $totalPurchasesSpend = 0;
            $entries = [];

            foreach ($groupReports as $rep) {
                $rd = $rep->report_date;
                $dStr = $rd ? $rd->format('Y-m-d') : '';
                $snapshot = $dStr !== '' ? $phase2->buildDailyReportAutoSnapshot($proj, $dStr) : [
                    'attendance' => ['present_count' => 0, 'half_day_count' => 0, 'sick_count' => 0, 'permit_count' => 0, 'absent_count' => 0, 'total_workers_present' => 0],
                    'purchases' => ['purchases_count' => 0, 'total_spend' => 0, 'invoices' => []],
                ];

                $wLabel = $weatherLabelOf($rep->weather_morning);
                $weatherCounts[$wLabel] = ($weatherCounts[$wLabel] ?? 0) + 1;

                $workItems = is_array($rep->work_items) ? array_values($rep->work_items) : [];
                $rawPhotos = is_array($rep->photos) ? $rep->photos : [];
                $totalWorkItems += count($workItems) > 0 ? count($workItems) : 1;
                $totalPhotos += count($rawPhotos);
                $workersPresent = (int) ($snapshot['attendance']['total_workers_present'] ?? 0);
                $totalWorkersSum += $workersPresent;
                $totalPurchasesCount += (int) ($snapshot['purchases']['purchases_count'] ?? 0);
                $totalPurchasesSpend += (int) ($snapshot['purchases']['total_spend'] ?? 0);

                $embeddedPhotos = [];
                if ($includePhotos) {
                    foreach ($rawPhotos as $photo) {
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
                }

                $entries[] = [
                    'id' => $rep->id,
                    'ref_no' => $rep->ref_no,
                    'date_iso' => $dStr,
                    'day_name' => $rd ? ($idDaysTitle[$rd->dayOfWeek] ?? '') : '',
                    'day_name_en' => $rd ? ($enDaysTitle[$rd->dayOfWeek] ?? '') : '',
                    'date_long' => $formatIndoLong($rd),
                    'date_short' => $rd ? $rd->format('d/m/Y') : '-',
                    'date_pill_en' => $rd ? (($enMonthsShort[(int) $rd->month] ?? $rd->format('M')).' '.$rd->format('j, Y')) : '-',
                    'weather_label' => $wLabel,
                    'weather_label_en' => $weatherLabelEnOf($rep->weather_morning),
                    'checklist_note' => 'Exported from RIM Konstruksi',
                    'progress_percent' => $rep->progress_percent,
                    'work_summary' => $rep->work_summary ?? '',
                    'work_items' => $workItems,
                    'issues' => $rep->issues,
                    'tomorrow_plan' => $rep->tomorrow_plan,
                    'reporter_name' => $rep->creator?->name ?? 'Admin Konstruksi',
                    'workers_present' => $workersPresent,
                    'attendance' => $snapshot['attendance'],
                    'purchases_count' => (int) ($snapshot['purchases']['purchases_count'] ?? 0),
                    'purchases_spend' => (int) ($snapshot['purchases']['total_spend'] ?? 0),
                    'purchase_invoices' => $snapshot['purchases']['invoices'] ?? [],
                    'embedded_photos' => $embeddedPhotos,
                    'photo_count' => count($rawPhotos),
                ];
            }

            $minDate = $groupReports->min('report_date');
            $maxDate = $groupReports->max('report_date');
            $latestProgress = $groupReports->last()?->progress_percent ?? $proj->progress_percent ?? 0;

            if ($weekLabelOverride !== '') {
                $computedWeekLabel = $weekLabelOverride;
            } elseif ($periodPreset === 'monthly' && $minDate) {
                $computedWeekLabel = ($enMonthsUpper[(int) $minDate->month] ?? strtoupper($minDate->format('F'))).' '.$minDate->format('Y');
            } elseif ($proj->start_date && $minDate) {
                $weekNum = max(1, (int) floor($proj->start_date->copy()->startOfDay()->diffInDays($minDate->copy()->startOfDay(), false) / 7) + 1);
                $computedWeekLabel = 'WEEK '.str_pad((string) $weekNum, 2, '0', STR_PAD_LEFT);
            } else {
                $computedWeekLabel = 'WEEK '.str_pad((string) ($minDate ? $minDate->weekOfMonth : 1), 2, '0', STR_PAD_LEFT);
            }

            $groups[] = [
                'project' => $proj,
                'project_code' => $proj->resolvedProjectCode(),
                'project_name' => $proj->name,
                'client_name' => $proj->client_name ?: 'Klien',
                'location' => $proj->cleanLocation() ?: '-',
                'progress_percent' => (int) $latestProgress,
                'total_reports' => count($entries),
                'weather_summary' => collect($weatherCounts)
                    ->map(fn (int $cnt, string $lbl): string => "{$cnt} {$lbl}")
                    ->implode(' · '),
                'total_work_items' => $totalWorkItems,
                'total_photos' => $totalPhotos,
                'avg_workers_present' => count($entries) > 0 ? round($totalWorkersSum / count($entries), 1) : 0,
                'total_purchases_count' => $totalPurchasesCount,
                'total_purchases_spend' => $totalPurchasesSpend,
                'week_label' => $computedWeekLabel,
                'cover_date_range' => $formatCoverDateRange($minDate, $maxDate),
                'date_range_label' => ($minDate && $maxDate && $minDate->equalTo($maxDate))
                    ? $formatIndoLong($minDate)
                    : $formatIndoLong($minDate).' – '.$formatIndoLong($maxDate),
                'entries' => $entries,
            ];
        }

        $office = OfficeSetting::current();
        $logoDataUri = $this->resolveDataUri($office->company_logo_url ?: '/rim-projects-logo.png');
        $coverWaveDataUri = $this->resolveBrandAssetDataUri('rim-cover-wave.png');
        $stampDataUri = $this->resolveBrandAssetDataUri('rim-stamp.png');
        $signatureDataUri = $this->resolveBrandAssetDataUri('rim-signature.png');
        $adminProjectSigDataUri = $this->resolveBrandAssetDataUri('rim-signature-admin-project.png');
        $siteSupervisorSigDataUri = $this->resolveBrandAssetDataUri('rim-signature-site-supervisor.png');

        $slugPart = count($groups) === 1
            ? Str::slug($groups[0]['project_code'].'-'.$periodPreset)
            : Str::slug('multi-proyek-'.$periodPreset);
        $filename = 'Laporan-Periodik-'.($slugPart ?: 'lhp').'-'.Carbon::today()->format('Ymd').'.pdf';

        $pdf = Pdf::loadView('construction.periodic-daily-report-pdf', [
            'periodTitle' => $periodTitle,
            'coverTitleLine1' => $coverTitleLine1,
            'coverTitleLine2' => $coverTitleLine2,
            'isClientVersion' => $isClientVersion,
            'includePhotos' => $includePhotos,
            'groups' => $groups,
            'generatedDateLong' => $formatIndoLong(Carbon::today()),
            'office' => $office,
            'logoDataUri' => $logoDataUri,
            'coverWaveDataUri' => $coverWaveDataUri,
            'stampDataUri' => $stampDataUri,
            'signatureDataUri' => $signatureDataUri,
            'adminProjectSigDataUri' => $adminProjectSigDataUri,
            'siteSupervisorSigDataUri' => $siteSupervisorSigDataUri,
            'signers' => [
                'prepared_by_name' => $preparedByName,
                'approved_by_name' => $approvedByName,
                'checked_by_name' => $checkedByName,
            ],
        ])->setPaper('a4', 'portrait');

        return $request->boolean('inline')
            ? $pdf->stream($filename)
            : $pdf->download($filename);
    }

    /**
     * Serve private brand assets (official stamp/signature/cover wave) to authorized construction workspace admins.
     */
    public function brandAsset(Request $request, string $filename): BinaryFileResponse
    {
        $this->authorizeWorkspace($request);

        $safeName = basename($filename);
        abort_unless(in_array($safeName, [
            'rim-stamp.png',
            'rim-signature.png',
            'rim-signature-admin-project.png',
            'rim-signature-site-supervisor.png',
            'rim-cover-wave.png',
        ], true), 404);

        $path = resource_path("assets/brand/{$safeName}");
        abort_unless(is_file($path), 404);

        return response()->file($path, [
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }

    private function resolveDataUri(string $relativePath): ?string
    {
        $pathOnly = parse_url($relativePath, PHP_URL_PATH) ?: $relativePath;
        $path = public_path(ltrim($pathOnly, '/'));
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

    /**
     * Dedicated company-wide Office Attendance page (/konstruksi/kantor/absensi).
     */
    public function officeAttendance(Request $request): Response
    {
        $user = $this->authorizeWorkspace($request);
        $dateRaw = (string) $request->query('date', Carbon::today()->format('Y-m-d'));

        try {
            $selectedDate = Carbon::parse($dateRaw)->format('Y-m-d');
        } catch (\Throwable) {
            $selectedDate = Carbon::today()->format('Y-m-d');
        }

        $officeEmployees = Employee::query()
            ->with('user:id,name,email,photo_url')
            ->where('work_type', 'kantor')
            ->orderBy('employee_code')
            ->get();

        $userIds = $officeEmployees->pluck('user_id')->filter()->values();

        $todayRecords = $userIds->isNotEmpty()
            ? Attendance::query()
                ->whereIn('user_id', $userIds)
                ->whereDate('date', $selectedDate)
                ->get()
                ->keyBy('user_id')
            : collect();

        $rows = $officeEmployees->map(function (Employee $emp) use ($todayRecords): array {
            /** @var Attendance|null $att */
            $att = $emp->user_id ? $todayRecords->get($emp->user_id) : null;

            return [
                'employee_id' => $emp->id,
                'employee_code' => $emp->employee_code ?: '-',
                'name' => $emp->user?->name ?? '-',
                'position' => $emp->position ?: 'Staf Kantor',
                'department' => $emp->department ?: '-',
                'photo_url' => $emp->user?->photo_url,
                'status' => $att?->status ?? 'absent',
                'mode' => $att?->mode,
                'check_in' => $att?->check_in_at?->format('H:i') ?? '-',
                'check_out' => $att?->check_out_at?->format('H:i') ?? '-',
                'actual_work_minutes' => (int) ($att?->actual_work_minutes ?? 0),
                'notes' => $att?->notes,
            ];
        })->values();

        $presentCount = $rows->filter(fn (array $r): bool => in_array($r['status'], ['present', 'wfh', 'site_visit', 'on_time'], true))->count();
        $lateOrShortCount = $rows->filter(fn (array $r): bool => in_array($r['status'], ['late', 'shortage', 'half_day'], true))->count();
        $absentCount = $rows->filter(fn (array $r): bool => $r['status'] === 'absent')->count();

        $recentLogs = $userIds->isNotEmpty()
            ? Attendance::query()
                ->with('user:id,name')
                ->whereIn('user_id', $userIds)
                ->orderByDesc('date')
                ->orderByDesc('id')
                ->limit(30)
                ->get()
                ->map(fn (Attendance $att): array => [
                    'id' => $att->id,
                    'date_formatted' => $att->date?->translatedFormat('d M Y') ?? '-',
                    'name' => $att->user?->name ?? '-',
                    'status' => $att->status,
                    'mode' => $att->mode ?: '-',
                    'check_in' => $att->check_in_at?->format('H:i') ?? '-',
                    'check_out' => $att->check_out_at?->format('H:i') ?? '-',
                    'actual_work_minutes' => (int) ($att->actual_work_minutes ?? 0),
                ])
                ->values()
            : collect();

        return Inertia::render('Construction/Office/Attendance', [
            'selectedDate' => $selectedDate,
            'selectedDateFormatted' => Carbon::parse($selectedDate)->translatedFormat('d F Y'),
            'canOpenStudioMonitoring' => $user->role === 'super_admin',
            'summary' => [
                'total_office_employees' => $officeEmployees->count(),
                'present_count' => $presentCount,
                'late_or_short_count' => $lateOrShortCount,
                'absent_count' => $absentCount,
            ],
            'rows' => $rows,
            'recentLogs' => $recentLogs,
        ]);
    }

    /**
     * Dedicated company-wide Employees, Wage Payroll & Kasbon page (/konstruksi/kantor/karyawan-gaji).
     */
    public function officeWorkforce(Request $request): Response
    {
        $user = $this->authorizeWorkspace($request);

        $officeEmployees = Employee::query()
            ->with('user:id,name,email,photo_url')
            ->where('work_type', 'kantor')
            ->orderBy('employee_code')
            ->get()
            ->map(fn (Employee $emp): array => [
                'id' => $emp->id,
                'employee_code' => $emp->employee_code ?: '-',
                'name' => $emp->user?->name ?? '-',
                'email' => $emp->user?->email ?? '-',
                'position' => $emp->position ?: 'Staf Kantor',
                'department' => $emp->department ?: '-',
                'employment_status' => $emp->employment_status ?: 'Aktif',
                'base_salary' => (int) $emp->base_salary,
                'fixed_allowance' => (int) $emp->fixed_allowance,
                'bank_name' => $emp->bank_name ?: '-',
                'bank_account_number' => $emp->bank_account_number ?: '-',
            ])
            ->values();

        $activeWorkersCount = ConstructionWorker::query()->where('is_active', true)->count();

        $openAdvancesQuery = ConstructionWorkerAdvance::query()
            ->with(['project:id,name,project_code', 'worker:id,name,code,role_type'])
            ->orderByDesc('advance_date')
            ->orderByDesc('id')
            ->get()
            ->filter(fn (ConstructionWorkerAdvance $a): bool => $a->remainingAmount() > 0);

        $openAdvances = $openAdvancesQuery->map(fn (ConstructionWorkerAdvance $a): array => [
            'id' => $a->id,
            'ref_no' => $a->ref_no,
            'project_id' => $a->project_id,
            'project_code' => $a->project?->resolvedProjectCode() ?? '-',
            'project_name' => $a->project?->name ?? '-',
            'worker_name' => $a->worker?->name ?? '-',
            'worker_code' => $a->worker?->code ?? '-',
            'advance_date_formatted' => $a->advance_date?->translatedFormat('d M Y') ?? '-',
            'amount' => (int) $a->amount,
            'repaid_amount' => (int) $a->repaid_amount,
            'remaining_amount' => $a->remainingAmount(),
        ])->values();

        $recentPayrolls = ConstructionWagePayroll::query()
            ->with(['project:id,name,project_code'])
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->limit(30)
            ->get()
            ->map(fn (ConstructionWagePayroll $p): array => [
                'id' => $p->id,
                'ref_no' => $p->ref_no,
                'project_id' => $p->project_id,
                'project_code' => $p->project?->resolvedProjectCode() ?? '-',
                'project_name' => $p->project?->name ?? '-',
                'period_label' => ($p->period_start?->translatedFormat('d M') ?? '-').' – '.($p->period_end?->translatedFormat('d M Y') ?? '-'),
                'payment_date_formatted' => $p->payment_date?->translatedFormat('d M Y') ?? '-',
                'gross_total' => (int) $p->gross_total,
                'kasbon_deduction_total' => (int) $p->kasbon_deduction_total,
                'net_paid_total' => (int) $p->net_paid_total,
                'pdf_url' => route('construction.projects.payrolls.pdf', [$p->project_id, $p->id]),
            ])
            ->values();

        return Inertia::render('Construction/Office/Workforce', [
            'canOpenStudioPayroll' => $user->role === 'super_admin',
            'summary' => [
                'office_employees_count' => $officeEmployees->count(),
                'active_field_workers_count' => $activeWorkersCount,
                'open_advances_count' => $openAdvances->count(),
                'open_advances_total' => (int) $openAdvances->sum('remaining_amount'),
                'total_payroll_net' => (int) $recentPayrolls->sum('net_paid_total'),
            ],
            'officeEmployees' => $officeEmployees,
            'openAdvances' => $openAdvances,
            'recentPayrolls' => $recentPayrolls,
        ]);
    }

    /**
     * Display the company-wide Laporan & Analisis Hub (Holsite /reports parity).
     */
    public function reports(Request $request): Response
    {
        $this->authorizeWorkspace($request);
        $filters = $this->parseReportFilters($request);
        $startStr = $filters['start_date'];
        $endStr = $filters['end_date'];
        $pphRate = $filters['pph_rate'];
        $today = Carbon::today();

        $daysSpan = max(1, (int) $filters['start']->diffInDays($filters['end']) + 1);
        $prevEnd = $filters['start']->copy()->subDay();
        $prevStart = $prevEnd->copy()->subDays($daysSpan - 1);

        $periodIncome = (int) ConstructionClientPayment::query()
            ->whereDate('payment_date', '>=', $startStr)
            ->whereDate('payment_date', '<=', $endStr)
            ->sum('amount');

        $prevIncome = (int) ConstructionClientPayment::query()
            ->whereDate('payment_date', '>=', $prevStart->format('Y-m-d'))
            ->whereDate('payment_date', '<=', $prevEnd->format('Y-m-d'))
            ->sum('amount');

        $otherIncome = (int) ConstructionTransaction::query()
            ->where('type', 'income')
            ->where('category', '!=', 'pembayaran_klien')
            ->whereDate('transaction_date', '>=', $startStr)
            ->whereDate('transaction_date', '<=', $endStr)
            ->sum('amount');

        $totalRevenue = $periodIncome + $otherIncome;

        $expenseTxs = ConstructionTransaction::query()
            ->where('type', 'expense')
            ->whereDate('transaction_date', '>=', $startStr)
            ->whereDate('transaction_date', '<=', $endStr)
            ->get();

        $prevExpenseTotal = (int) ConstructionTransaction::query()
            ->where('type', 'expense')
            ->whereDate('transaction_date', '>=', $prevStart->format('Y-m-d'))
            ->whereDate('transaction_date', '<=', $prevEnd->format('Y-m-d'))
            ->sum('amount');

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

        $accountBalances = $this->finance->computeAccountBalances();
        $projectVirtualBalances = $accountBalances['project_virtual_balances'];
        $projects = $this->accessibleFieldProjects();

        $pnlProjects = [];
        $receivablesByProject = [];

        foreach ($projects as $project) {
            $metrics = $this->finance->computeProjectMetrics($project, $projectVirtualBalances);
            $overdueTermsCount = 0;
            foreach ($project->constructionClientTerms as $term) {
                if ($term->remainingAmount() > 0 && $term->target_date && $term->target_date->lt($today)) {
                    $overdueTermsCount++;
                }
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
                'client_receivable' => (int) $metrics['client_receivable'],
                'total_expenses' => (int) $metrics['total_expenses'],
                'unpaid_payables' => (int) $metrics['unpaid_payables'],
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
                'client_receivable' => (int) $metrics['client_receivable'],
                'retention_percent' => (float) $metrics['retention_percent'],
                'retention_amount' => (int) $metrics['retention_amount'],
                'overdue_terms_count' => $overdueTermsCount,
                'billing_percent' => (float) $metrics['billing_percent'],
            ];
        }

        // Payable Aging (unfiltered snapshot so outstanding debt is always accurate)
        $unpaidDebtsRaw = ConstructionDebt::query()
            ->with(['project:id,name,project_code'])
            ->where('direction', 'payable')
            ->get()
            ->filter(fn (ConstructionDebt $d): bool => $d->remainingAmount() > 0);

        $agingBuckets = [
            'current_0_30' => 0,
            'days_31_60' => 0,
            'days_61_90' => 0,
            'over_90' => 0,
            'total_unpaid' => 0,
        ];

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

        // Purchases & Equipment in range
        $purchaseItems = ConstructionPurchaseItem::query()
            ->whereHas('purchase', function ($q) use ($startStr, $endStr): void {
                $q->whereDate('purchase_date', '>=', $startStr)
                    ->whereDate('purchase_date', '<=', $endStr);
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
            ->values();

        $purchasesInRange = ConstructionPurchase::query()
            ->whereDate('purchase_date', '>=', $startStr)
            ->whereDate('purchase_date', '<=', $endStr)
            ->get();

        $topSuppliers = $purchasesInRange
            ->groupBy(fn (ConstructionPurchase $p): string => $p->supplier_name ?: 'Tanpa Supplier')
            ->map(fn (Collection $group, string $name): array => [
                'supplier_name' => $name,
                'total' => (int) $group->sum('total_amount'),
                'invoices_count' => $group->count(),
                'credit_count' => $group->where('payment_type', 'credit')->count(),
            ])
            ->sortByDesc('total')
            ->take(10)
            ->values();

        $equipmentRentals = ConstructionEquipmentRental::query()
            ->with(['project:id,name,project_code'])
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
                'total_cost' => (int) $r->total_cost,
                'start_date_formatted' => $r->start_date?->translatedFormat('d M Y') ?? '-',
                'end_date_formatted' => $r->end_date?->translatedFormat('d M Y') ?? '-',
                'status' => $r->status,
            ])
            ->values();

        // Workforce & Subcontracts
        $payrollsInRange = ConstructionWagePayroll::query()
            ->with(['project:id,name,project_code'])
            ->whereDate('payment_date', '>=', $startStr)
            ->whereDate('payment_date', '<=', $endStr)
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
            ->values();

        $openAdvances = ConstructionWorkerAdvance::query()
            ->with(['project:id,name,project_code', 'worker:id,name,code'])
            ->get()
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
            ->values();

        $subcontracts = ConstructionSubcontract::query()
            ->with(['project:id,name,project_code', 'payments'])
            ->orderByDesc('id')
            ->get()
            ->map(fn (ConstructionSubcontract $s): array => [
                'id' => $s->id,
                'ref_no' => $s->ref_no,
                'project_id' => $s->project_id,
                'project_code' => $s->project?->resolvedProjectCode() ?? '-',
                'project_name' => $s->project?->name ?? '-',
                'vendor_name' => $s->vendor_name,
                'scope_title' => $s->scope_title,
                'contract_value' => (int) $s->contract_value,
                'progress_percent' => (int) $s->progress_percent,
                'paid_total' => $s->paidAmount(),
                'remaining_amount' => $s->remainingAmount(),
                'status' => $s->status,
            ])
            ->values();

        return Inertia::render('Construction/Reports/Index', [
            'filters' => [
                'start_date' => $startStr,
                'end_date' => $endStr,
                'pph_rate' => $pphRate,
            ],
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
                    ->values(),
                'previous' => [
                    'revenue' => $prevIncome,
                    'expense' => $prevExpenseTotal,
                    'net_profit' => $prevNetProfit,
                ],
            ],
            'pnlProjects' => $pnlProjects,
            'cashAndBank' => [
                'cashflow12m' => $this->finance->computeCashflow12Months(null),
                'total_cash' => (int) $accountBalances['total_cash'],
                'bank_cash' => (int) $accountBalances['bank_cash'],
                'petty_cash' => (int) $accountBalances['petty_cash'],
                'company_virtual_balance' => (int) $accountBalances['company_virtual_balance'],
                'accounts' => $accountBalances['accounts'],
            ],
            'receivablesAndPayables' => [
                'receivablesByProject' => $receivablesByProject,
                'payableAging' => $agingBuckets,
                'unpaidPayables' => array_slice($unpaidPayablesList, 0, 30),
            ],
            'purchasesAndEquipment' => [
                'total_purchases' => (int) $purchasesInRange->sum('total_amount'),
                'purchases_count' => $purchasesInRange->count(),
                'purchasesByCategory' => $purchasesByCategory,
                'topSuppliers' => $topSuppliers,
                'equipmentRentals' => $equipmentRentals,
            ],
            'workforceAndSubcontracts' => [
                'payrollByProject' => $payrollByProject,
                'total_payroll_net' => (int) $payrollsInRange->sum('net_paid_total'),
                'openAdvances' => $openAdvances,
                'total_open_advances' => (int) $openAdvances->sum('remaining_amount'),
                'subcontracts' => $subcontracts,
            ],
        ]);
    }

    /**
     * Stream company-wide CSV report export with UTF-8 BOM.
     */
    public function exportReportCsv(Request $request): StreamedResponse
    {
        $this->authorizeWorkspace($request);
        $filters = $this->parseReportFilters($request);
        $type = (string) $request->query('type', 'pnl_projects');
        $allowedTypes = ['pnl_projects', 'aging_payables', 'aging_receivables', 'purchases', 'payroll', 'subcontracts'];
        if (! in_array($type, $allowedTypes, true)) {
            $type = 'pnl_projects';
        }

        $filename = "laporan-konstruksi-{$type}-{$filters['start_date']}-sd-{$filters['end_date']}.csv";

        return response()->streamDownload(function () use ($type, $filters): void {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }
            fwrite($out, "\xEF\xBB\xBF");

            $accountBalances = $this->finance->computeAccountBalances();
            $projectVirtualBalances = $accountBalances['project_virtual_balances'];

            if ($type === 'pnl_projects') {
                fputcsv($out, ['Kode Proyek', 'Nama Proyek', 'Klien', 'Status', 'Progres (%)', 'Nilai Kontrak', 'Termin Masuk', 'Piutang Klien', 'Biaya Terealisasi', 'Hutang Belum Lunas', 'Est. Margin', 'Margin (%)']);
                foreach ($this->accessibleFieldProjects() as $project) {
                    $m = $this->finance->computeProjectMetrics($project, $projectVirtualBalances);
                    fputcsv($out, [
                        $project->resolvedProjectCode(),
                        $project->name,
                        $project->client_name ?: '-',
                        $project->status,
                        (int) ($project->progress_percent ?? 0),
                        (int) $m['contract_value'],
                        (int) $m['client_paid'],
                        (int) $m['client_receivable'],
                        (int) $m['total_expenses'],
                        (int) $m['unpaid_payables'],
                        (int) $m['est_margin'],
                        (float) $m['est_margin_percent'],
                    ]);
                }
            } elseif ($type === 'aging_payables') {
                $today = Carbon::today();
                fputcsv($out, ['No Ref', 'Proyek', 'Supplier / Pihak', 'Kategori', 'Jatuh Tempo', 'Umur (Hari)', 'Total Hutang', 'Sisa Belum Lunas']);
                $debts = ConstructionDebt::query()->with('project:id,name,project_code')->where('direction', 'payable')->orderBy('due_date')->get();
                foreach ($debts as $d) {
                    $rem = $d->remainingAmount();
                    if ($rem <= 0) {
                        continue;
                    }
                    $refDate = $d->due_date ?: $d->transaction_date;
                    $ageDays = $refDate ? max(0, (int) $refDate->diffInDays($today, false)) : 0;
                    fputcsv($out, [
                        $d->ref_no,
                        $d->project ? $d->project->resolvedProjectCode().' - '.$d->project->name : 'Perusahaan / Kantor',
                        $d->counterparty_name,
                        $d->category,
                        $d->due_date?->format('Y-m-d') ?? '-',
                        $ageDays,
                        (int) $d->total_amount,
                        $rem,
                    ]);
                }
            } elseif ($type === 'aging_receivables') {
                fputcsv($out, ['Kode Proyek', 'Nama Proyek', 'Klien', 'Nilai Kontrak', 'Termin Masuk', 'Piutang Klien', 'Retensi (%)', 'Nominal Retensi']);
                foreach ($this->accessibleFieldProjects() as $project) {
                    $m = $this->finance->computeProjectMetrics($project, $projectVirtualBalances);
                    fputcsv($out, [
                        $project->resolvedProjectCode(),
                        $project->name,
                        $project->client_name ?: '-',
                        (int) $m['contract_value'],
                        (int) $m['client_paid'],
                        (int) $m['client_receivable'],
                        (float) $m['retention_percent'],
                        (int) $m['retention_amount'],
                    ]);
                }
            } elseif ($type === 'purchases') {
                fputcsv($out, ['No Ref', 'Tanggal', 'Proyek', 'Supplier', 'No Nota', 'Metode', 'Total']);
                $purchases = ConstructionPurchase::query()
                    ->with('project:id,name,project_code')
                    ->whereDate('purchase_date', '>=', $filters['start_date'])
                    ->whereDate('purchase_date', '<=', $filters['end_date'])
                    ->orderByDesc('purchase_date')
                    ->get();
                foreach ($purchases as $p) {
                    fputcsv($out, [
                        $p->ref_no,
                        $p->purchase_date?->format('Y-m-d') ?? '-',
                        $p->project ? $p->project->resolvedProjectCode().' - '.$p->project->name : 'Perusahaan / Kantor',
                        $p->supplier_name ?: '-',
                        $p->invoice_number ?: '-',
                        $p->payment_type,
                        (int) $p->total_amount,
                    ]);
                }
            } elseif ($type === 'payroll') {
                fputcsv($out, ['No Ref', 'Tanggal Bayar', 'Proyek', 'Periode', 'Total Bruto', 'Potongan Kasbon', 'Total Netto Dibayar']);
                $payrolls = ConstructionWagePayroll::query()
                    ->with('project:id,name,project_code')
                    ->whereDate('payment_date', '>=', $filters['start_date'])
                    ->whereDate('payment_date', '<=', $filters['end_date'])
                    ->orderByDesc('payment_date')
                    ->get();
                foreach ($payrolls as $p) {
                    fputcsv($out, [
                        $p->ref_no,
                        $p->payment_date?->format('Y-m-d') ?? '-',
                        $p->project ? $p->project->resolvedProjectCode().' - '.$p->project->name : '-',
                        ($p->period_start?->format('Y-m-d') ?? '-').' s/d '.($p->period_end?->format('Y-m-d') ?? '-'),
                        (int) $p->gross_total,
                        (int) $p->kasbon_deduction_total,
                        (int) $p->net_paid_total,
                    ]);
                }
            } elseif ($type === 'subcontracts') {
                fputcsv($out, ['No SPK', 'Proyek', 'Subkontraktor', 'Lingkup Pekerjaan', 'Nilai Kontrak', 'Progres (%)', 'Sudah Dibayar', 'Sisa', 'Status']);
                $subs = ConstructionSubcontract::query()->with(['project:id,name,project_code', 'payments'])->get();
                foreach ($subs as $s) {
                    fputcsv($out, [
                        $s->ref_no,
                        $s->project ? $s->project->resolvedProjectCode().' - '.$s->project->name : '-',
                        $s->vendor_name,
                        $s->scope_title,
                        (int) $s->contract_value,
                        (int) $s->progress_percent,
                        $s->paidAmount(),
                        $s->remainingAmount(),
                        $s->status,
                    ]);
                }
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Display the local live-data RIM AI assistant page.
     */
    public function ai(Request $request): Response
    {
        $this->authorizeWorkspace($request);
        $accountBalances = $this->finance->computeAccountBalances();
        $projects = $this->accessibleFieldProjects();
        $projectVirtualBalances = $accountBalances['project_virtual_balances'];

        $totalReceivable = 0;
        foreach ($projects as $project) {
            $m = $this->finance->computeProjectMetrics($project, $projectVirtualBalances);
            $totalReceivable += (int) $m['client_receivable'];
        }

        $unpaidPayables = (int) ConstructionDebt::query()
            ->where('direction', 'payable')
            ->get()
            ->sum(fn (ConstructionDebt $d): int => $d->remainingAmount());

        $openAdvances = (int) ConstructionWorkerAdvance::query()
            ->get()
            ->sum(fn (ConstructionWorkerAdvance $a): int => $a->remainingAmount());

        return Inertia::render('Construction/Ai/Index', [
            'quickStats' => [
                'active_projects' => $projects->whereIn('status', ['planning', 'ongoing', 'review', 'retention'])->count(),
                'total_cash' => (int) $accountBalances['total_cash'],
                'unpaid_payables' => $unpaidPayables,
                'client_receivable' => $totalReceivable,
                'open_advances' => $openAdvances,
                'active_rentals' => ConstructionEquipmentRental::query()->where('status', 'active')->count(),
            ],
            'suggestedPrompts' => [
                'Cek hutang jatuh tempo',
                'Ringkasan saldo kas & bank',
                'Proyek dengan margin terendah',
                'Belanja material bulan ini',
                'Saldo kasbon & upah pekerja',
                'Status sewa alat aktif',
                'Rekap SPK subkontraktor',
                'Ringkasan eksekutif bisnis',
            ],
        ]);
    }

    /**
     * Handle live-data natural Indonesian queries for RIM AI.
     */
    public function aiQuery(Request $request): JsonResponse
    {
        $this->authorizeWorkspace($request);
        $validated = $request->validate([
            'query' => ['required', 'string', 'max:500'],
        ]);

        $raw = (string) $validated['query'];
        $q = mb_strtolower(trim($raw));
        $today = Carbon::today();
        $fmt = fn (int $amount): string => 'Rp '.number_format($amount, 0, ',', '.');

        $accountBalances = $this->finance->computeAccountBalances();
        $projects = $this->accessibleFieldProjects();
        $projectVirtualBalances = $accountBalances['project_virtual_balances'];

        if (str_contains($q, 'hutang') || str_contains($q, 'jatuh tempo') || str_contains($q, 'tagihan') || str_contains($q, 'utang') || str_contains($q, 'supplier')) {
            $debts = ConstructionDebt::query()
                ->with('project:id,name,project_code')
                ->where('direction', 'payable')
                ->orderBy('due_date')
                ->get()
                ->filter(fn (ConstructionDebt $d): bool => $d->remainingAmount() > 0)
                ->values();

            $totalUnpaid = (int) $debts->sum(fn (ConstructionDebt $d): int => $d->remainingAmount());
            $overdueCount = $debts->filter(fn (ConstructionDebt $d): bool => $d->due_date !== null && $d->due_date->lt($today))->count();

            $rows = $debts->take(8)->map(fn (ConstructionDebt $d): array => [
                'title' => $d->counterparty_name,
                'subtitle' => ($d->project?->resolvedProjectCode() ?? 'CMPNY').' · Jatuh tempo '.($d->due_date?->translatedFormat('d M Y') ?? '-'),
                'value' => $fmt($d->remainingAmount()),
                'badge' => ($d->due_date && $d->due_date->lt($today)) ? 'Lewat Tempo' : 'Aktif',
                'tone' => ($d->due_date && $d->due_date->lt($today)) ? 'danger' : 'warning',
                'href' => route('construction.debts.index'),
            ])->values()->all();

            return response()->json([
                'intent' => 'debts',
                'answer' => $debts->isEmpty()
                    ? 'Saat ini tidak ada hutang usaha yang belum lunas. Posisi kewajiban kepada supplier dan subkontraktor bersih.'
                    : "Terdapat {$debts->count()} hutang berjalan dengan total sisa {$fmt($totalUnpaid)} ({$overdueCount} sudah lewat jatuh tempo).",
                'kpis' => [
                    ['label' => 'Total Hutang', 'value' => $fmt($totalUnpaid)],
                    ['label' => 'Jumlah Tagihan', 'value' => (string) $debts->count()],
                    ['label' => 'Lewat Tempo', 'value' => (string) $overdueCount],
                ],
                'rows' => $rows,
                'links' => [
                    ['label' => 'Buka Hutang & Piutang', 'href' => route('construction.debts.index')],
                    ['label' => 'Aging Hutang', 'href' => route('construction.reports.index')],
                ],
                'generated_at' => now()->format('H:i'),
            ]);
        }

        if (str_contains($q, 'piutang') || str_contains($q, 'termin') || str_contains($q, 'klien') || str_contains($q, 'retensi')) {
            $items = $projects->map(function (Project $p) use ($projectVirtualBalances): array {
                $m = $this->finance->computeProjectMetrics($p, $projectVirtualBalances);

                return [
                    'id' => $p->id,
                    'code' => $p->resolvedProjectCode(),
                    'name' => $p->name,
                    'receivable' => (int) $m['client_receivable'],
                    'retention' => (int) $m['retention_amount'],
                    'billing_pct' => (float) $m['billing_percent'],
                ];
            })->sortByDesc('receivable')->values();

            $totalReceivable = (int) $items->sum('receivable');
            $totalRetention = (int) $items->sum('retention');

            return response()->json([
                'intent' => 'receivables',
                'answer' => "Total piutang termin klien dari {$projects->count()} proyek sebesar {$fmt($totalReceivable)}, termasuk potensi retensi {$fmt($totalRetention)}.",
                'kpis' => [
                    ['label' => 'Total Piutang Klien', 'value' => $fmt($totalReceivable)],
                    ['label' => 'Total Retensi', 'value' => $fmt($totalRetention)],
                ],
                'rows' => $items->take(8)->map(fn (array $i): array => [
                    'title' => "{$i['code']} · {$i['name']}",
                    'subtitle' => "Termin masuk {$i['billing_pct']}% · Retensi {$fmt($i['retention'])}",
                    'value' => $fmt($i['receivable']),
                    'badge' => $i['receivable'] > 0 ? 'Belum Lunas' : 'Lunas',
                    'tone' => $i['receivable'] > 0 ? 'info' : 'success',
                    'href' => route('construction.projects.show', $i['id']),
                ])->values()->all(),
                'links' => [
                    ['label' => 'Laporan Piutang', 'href' => route('construction.reports.index')],
                    ['label' => 'Daftar Proyek', 'href' => route('construction.projects.index')],
                ],
                'generated_at' => now()->format('H:i'),
            ]);
        }

        if (str_contains($q, 'kas') || str_contains($q, 'bank') || str_contains($q, 'saldo') || str_contains($q, 'rekening') || str_contains($q, 'uang')) {
            $rows = collect($accountBalances['accounts'])->map(fn (array $acc): array => [
                'title' => "{$acc['code']} · {$acc['name']}",
                'subtitle' => $acc['account_type'] === 'petty_cash' ? 'Kas Kecil / Tunai' : ('Bank'.($acc['bank_name'] ? " {$acc['bank_name']}" : '')),
                'value' => $fmt((int) $acc['balance']),
                'badge' => $acc['balance'] < 0 ? 'Negatif' : 'Aktif',
                'tone' => $acc['balance'] < 0 ? 'danger' : 'success',
                'href' => route('construction.finance.index'),
            ])->values()->all();

            return response()->json([
                'intent' => 'cash',
                'answer' => "Total saldo kas & bank saat ini {$fmt((int) $accountBalances['total_cash'])} (Bank {$fmt((int) $accountBalances['bank_cash'])}, Kas Kecil {$fmt((int) $accountBalances['petty_cash'])}). Alokasi dana kantor (`CMPNY`) sebesar {$fmt((int) $accountBalances['company_virtual_balance'])}.",
                'kpis' => [
                    ['label' => 'Total Kas & Bank', 'value' => $fmt((int) $accountBalances['total_cash'])],
                    ['label' => 'Saldo Bank', 'value' => $fmt((int) $accountBalances['bank_cash'])],
                    ['label' => 'Dana CMPNY', 'value' => $fmt((int) $accountBalances['company_virtual_balance'])],
                ],
                'rows' => $rows,
                'links' => [
                    ['label' => 'Buka Kas & Keuangan', 'href' => route('construction.finance.index')],
                    ['label' => 'Perusahaan / Kantor', 'href' => route('construction.office.index')],
                ],
                'generated_at' => now()->format('H:i'),
            ]);
        }

        if (str_contains($q, 'margin') || str_contains($q, 'laba') || str_contains($q, 'rugi') || str_contains($q, 'untung') || str_contains($q, 'profit') || str_contains($q, 'terendah')) {
            $items = $projects->map(function (Project $p) use ($projectVirtualBalances): array {
                $m = $this->finance->computeProjectMetrics($p, $projectVirtualBalances);

                return [
                    'id' => $p->id,
                    'code' => $p->resolvedProjectCode(),
                    'name' => $p->name,
                    'contract' => (int) $m['contract_value'],
                    'margin' => (int) $m['est_margin'],
                    'margin_pct' => (float) $m['est_margin_percent'],
                    'health' => $m['health'],
                ];
            })->sortBy('margin_pct')->values();

            $totalMargin = (int) $items->sum('margin');
            $lowest = $items->first();

            return response()->json([
                'intent' => 'margin',
                'answer' => $lowest
                    ? "Total estimasi margin portofolio {$fmt($totalMargin)}. Proyek dengan persentase margin terendah saat ini adalah {$lowest['code']} ({$lowest['name']}) pada {$lowest['margin_pct']}%."
                    : 'Belum ada data proyek konstruksi untuk dihitung marginnya.',
                'kpis' => [
                    ['label' => 'Est. Margin Total', 'value' => $fmt($totalMargin)],
                    ['label' => 'Margin Terendah', 'value' => $lowest ? "{$lowest['margin_pct']}%" : '-'],
                    ['label' => 'Total Proyek', 'value' => (string) $items->count()],
                ],
                'rows' => $items->take(8)->map(fn (array $i): array => [
                    'title' => "{$i['code']} · {$i['name']}",
                    'subtitle' => "Kontrak {$fmt($i['contract'])} · Status {$i['health']}",
                    'value' => "{$fmt($i['margin'])} ({$i['margin_pct']}%)",
                    'badge' => $i['health'],
                    'tone' => $i['health'] === 'Defisit' ? 'danger' : ($i['health'] === 'Waspada' ? 'warning' : 'success'),
                    'href' => route('construction.projects.show', $i['id']),
                ])->values()->all(),
                'links' => [
                    ['label' => 'Buka Laba Rugi Proyek', 'href' => route('construction.reports.index')],
                ],
                'generated_at' => now()->format('H:i'),
            ]);
        }

        if (str_contains($q, 'belanja') || str_contains($q, 'material') || str_contains($q, 'pembelian') || str_contains($q, 'nota')) {
            $monthStart = $today->copy()->startOfMonth()->format('Y-m-d');
            $purchases = ConstructionPurchase::query()
                ->with('project:id,name,project_code')
                ->whereDate('purchase_date', '>=', $monthStart)
                ->orderByDesc('purchase_date')
                ->orderByDesc('id')
                ->get();

            $monthTotal = (int) $purchases->sum('total_amount');
            $creditTotal = (int) $purchases->where('payment_type', 'credit')->sum('total_amount');

            return response()->json([
                'intent' => 'purchases',
                'answer' => "Total belanja material bulan ini ({$today->translatedFormat('F Y')}) mencapai {$fmt($monthTotal)} dari {$purchases->count()} transaksi (kredit {$fmt($creditTotal)}).",
                'kpis' => [
                    ['label' => 'Belanja Bulan Ini', 'value' => $fmt($monthTotal)],
                    ['label' => 'Transaksi / Nota', 'value' => (string) $purchases->count()],
                    ['label' => 'Porsi Kredit', 'value' => $fmt($creditTotal)],
                ],
                'rows' => $purchases->take(8)->map(fn (ConstructionPurchase $p): array => [
                    'title' => ($p->supplier_name ?: 'Supplier Umum')." ({$p->ref_no})",
                    'subtitle' => ($p->project?->resolvedProjectCode() ?? 'CMPNY').' · '.($p->purchase_date?->translatedFormat('d M Y') ?? '-'),
                    'value' => $fmt((int) $p->total_amount),
                    'badge' => $p->payment_type === 'credit' ? 'Kredit' : 'Tunai',
                    'tone' => $p->payment_type === 'credit' ? 'warning' : 'success',
                    'href' => route('construction.purchases.index'),
                ])->values()->all(),
                'links' => [
                    ['label' => 'Buka Pembelian', 'href' => route('construction.purchases.index')],
                ],
                'generated_at' => now()->format('H:i'),
            ]);
        }

        if (str_contains($q, 'upah') || str_contains($q, 'payroll') || str_contains($q, 'gaji') || str_contains($q, 'kasbon') || str_contains($q, 'tukang') || str_contains($q, 'pekerja') || str_contains($q, 'absen')) {
            $activeWorkers = ConstructionWorker::query()->where('is_active', true)->count();
            $advances = ConstructionWorkerAdvance::query()
                ->with(['worker:id,name', 'project:id,name,project_code'])
                ->get()
                ->filter(fn (ConstructionWorkerAdvance $a): bool => $a->remainingAmount() > 0)
                ->values();
            $advancesTotal = (int) $advances->sum(fn (ConstructionWorkerAdvance $a): int => $a->remainingAmount());

            return response()->json([
                'intent' => 'workforce',
                'answer' => "Saat ini terdapat {$activeWorkers} pekerja lapangan aktif dan {$advances->count()} saldo kasbon belum lunas senilai {$fmt($advancesTotal)}.",
                'kpis' => [
                    ['label' => 'Pekerja Aktif', 'value' => (string) $activeWorkers],
                    ['label' => 'Kasbon Terbuka', 'value' => $fmt($advancesTotal)],
                ],
                'rows' => $advances->take(8)->map(fn (ConstructionWorkerAdvance $a): array => [
                    'title' => $a->worker?->name ?? '-',
                    'subtitle' => ($a->project?->resolvedProjectCode() ?? '-').' · '.($a->advance_date?->translatedFormat('d M Y') ?? '-'),
                    'value' => $fmt($a->remainingAmount()),
                    'badge' => 'Belum Lunas',
                    'tone' => 'warning',
                    'href' => route('construction.office.index'),
                ])->values()->all(),
                'links' => [
                    ['label' => 'Rekap Upah & Kasbon', 'href' => route('construction.office.index')],
                    ['label' => 'Master Pekerja', 'href' => route('construction.master-data.index')],
                ],
                'generated_at' => now()->format('H:i'),
            ]);
        }

        if (str_contains($q, 'alat') || str_contains($q, 'sewa') || str_contains($q, 'rental')) {
            $rentals = ConstructionEquipmentRental::query()
                ->with('project:id,name,project_code')
                ->where('status', 'active')
                ->orderBy('end_date')
                ->get();
            $overdueCount = $rentals->filter(fn (ConstructionEquipmentRental $r): bool => $r->end_date !== null && $r->end_date->lt($today))->count();

            return response()->json([
                'intent' => 'equipment',
                'answer' => $rentals->isEmpty()
                    ? 'Tidak ada alat berat atau peralatan konstruksi yang sedang dalam status sewa aktif saat ini.'
                    : "Ada {$rentals->count()} sewa alat aktif dengan total nilai {$fmt((int) $rentals->sum('total_cost'))} ({$overdueCount} melewati jadwal kembali).",
                'kpis' => [
                    ['label' => 'Sewa Aktif', 'value' => (string) $rentals->count()],
                    ['label' => 'Lewat Kembali', 'value' => (string) $overdueCount],
                    ['label' => 'Total Nilai Sewa', 'value' => $fmt((int) $rentals->sum('total_cost'))],
                ],
                'rows' => $rentals->take(8)->map(fn (ConstructionEquipmentRental $r): array => [
                    'title' => $r->equipment_name,
                    'subtitle' => ($r->project?->resolvedProjectCode() ?? '-').' · Kembali '.($r->end_date?->translatedFormat('d M Y') ?? '-'),
                    'value' => $fmt((int) $r->total_cost),
                    'badge' => ($r->end_date && $r->end_date->lt($today)) ? 'Telat Kembali' : 'Disewa',
                    'tone' => ($r->end_date && $r->end_date->lt($today)) ? 'danger' : 'info',
                    'href' => route('construction.office.index'),
                ])->values()->all(),
                'links' => [
                    ['label' => 'Inventaris Alat', 'href' => route('construction.office.index')],
                ],
                'generated_at' => now()->format('H:i'),
            ]);
        }

        if (str_contains($q, 'subkon') || str_contains($q, 'spk') || str_contains($q, 'borongan')) {
            $subs = ConstructionSubcontract::query()
                ->with(['project:id,name,project_code', 'payments'])
                ->where('status', 'active')
                ->get();

            return response()->json([
                'intent' => 'subcontracts',
                'answer' => $subs->isEmpty()
                    ? 'Saat ini belum ada SPK subkontraktor aktif.'
                    : "Terdapat {$subs->count()} SPK subkontraktor aktif dengan total nilai kontrak {$fmt((int) $subs->sum('contract_value'))}.",
                'kpis' => [
                    ['label' => 'SPK Aktif', 'value' => (string) $subs->count()],
                    ['label' => 'Nilai Kontrak', 'value' => $fmt((int) $subs->sum('contract_value'))],
                ],
                'rows' => $subs->take(8)->map(fn (ConstructionSubcontract $s): array => [
                    'title' => "{$s->vendor_name} · {$s->scope_title}",
                    'subtitle' => ($s->project?->resolvedProjectCode() ?? '-')." · Progres {$s->progress_percent}%",
                    'value' => $fmt($s->remainingAmount()),
                    'badge' => "{$s->progress_percent}%",
                    'tone' => 'info',
                    'href' => route('construction.projects.show', $s->project_id),
                ])->values()->all(),
                'links' => [
                    ['label' => 'Laporan Subkontraktor', 'href' => route('construction.reports.index')],
                ],
                'generated_at' => now()->format('H:i'),
            ]);
        }

        // Executive summary fallback
        $totalContract = 0;
        $totalReceivable = 0;
        $totalEstMargin = 0;
        foreach ($projects as $project) {
            $m = $this->finance->computeProjectMetrics($project, $projectVirtualBalances);
            $totalContract += (int) $m['contract_value'];
            $totalReceivable += (int) $m['client_receivable'];
            $totalEstMargin += (int) $m['est_margin'];
        }
        $totalPayables = (int) ConstructionDebt::query()
            ->where('direction', 'payable')
            ->get()
            ->sum(fn (ConstructionDebt $d): int => $d->remainingAmount());

        return response()->json([
            'intent' => 'summary',
            'answer' => "Ringkasan RIM Konstruksi hari ini: {$projects->count()} proyek lapangan (nilai kontrak {$fmt($totalContract)}), saldo kas & bank {$fmt((int) $accountBalances['total_cash'])}, piutang klien {$fmt($totalReceivable)}, hutang berjalan {$fmt($totalPayables)}, dan estimasi margin portofolio {$fmt($totalEstMargin)}. Coba tanyakan topik spesifik seperti hutang jatuh tempo, margin terendah, belanja bulan ini, atau kasbon pekerja.",
            'kpis' => [
                ['label' => 'Saldo Kas & Bank', 'value' => $fmt((int) $accountBalances['total_cash'])],
                ['label' => 'Piutang Klien', 'value' => $fmt($totalReceivable)],
                ['label' => 'Hutang Berjalan', 'value' => $fmt($totalPayables)],
                ['label' => 'Est. Margin', 'value' => $fmt($totalEstMargin)],
            ],
            'rows' => [],
            'links' => [
                ['label' => 'Dashboard', 'href' => route('construction.index')],
                ['label' => 'Perusahaan / Kantor', 'href' => route('construction.office.index')],
                ['label' => 'Laporan & Analisis', 'href' => route('construction.reports.index')],
            ],
            'generated_at' => now()->format('H:i'),
        ]);
    }
}
