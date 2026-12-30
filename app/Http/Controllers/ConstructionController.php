<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Attendance;
use App\Models\CalendarEvent;
use App\Models\ConstructionAccount;
use App\Models\ConstructionClientTerm;
use App\Models\ConstructionDebt;
use App\Models\ConstructionDebtPayment;
use App\Models\ConstructionEquipment;
use App\Models\ConstructionMaterial;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionSubcontract;
use App\Models\ConstructionSupplier;
use App\Models\ConstructionTransaction;
use App\Models\ConstructionWorker;
use App\Models\Project;
use App\Models\User;
use App\Services\ConstructionFinanceService;
use App\Services\ConstructionPhase3Service;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ConstructionController extends Controller
{
    public function __construct(public ConstructionFinanceService $finance) {}

    /**
     * Authorize access to RIM Konstruksi workspace (Super Admin & Admin only).
     */
    private function authorizeWorkspace(Request $request, bool $adminOnly = false): User
    {
        $user = $request->user();
        abort_unless($user instanceof User && $user->isAdmin(), 403);

        return $user;
    }

    /**
     * Query field/construction projects accessible by the user.
     *
     * @return Collection<int, Project>
     */
    private function accessibleFieldProjects(User $user): Collection
    {
        $query = Project::query()
            ->with(['owner:id,name,photo_url', 'members.employee', 'constructionClientTerms.payments'])
            ->whereIn('project_type', Project::FIELD_TYPES)
            ->orderByRaw("CASE WHEN status = 'ongoing' THEN 0 WHEN status = 'review' THEN 1 WHEN status = 'retention' THEN 2 WHEN status = 'planning' THEN 3 WHEN status = 'done_unpaid' THEN 4 WHEN status = 'on_hold' THEN 5 ELSE 6 END")
            ->orderByDesc('updated_at');

        if (! $user->isAdmin()) {
            $query->where(function ($q) use ($user): void {
                $q->where('owner_id', $user->id)
                    ->orWhereHas('members', fn ($m) => $m->where('users.id', $user->id));
            });
        }

        return $query->get();
    }

    /**
     * Display the RIM Konstruksi company-wide dashboard.
     */
    public function index(Request $request): Response
    {
        $user = $this->authorizeWorkspace($request);
        $today = Carbon::today();
        $canViewFinancials = $user->isAdmin();

        $fieldProjects = $this->accessibleFieldProjects($user);
        $accountBalances = $canViewFinancials ? $this->finance->computeAccountBalances() : null;
        $projectVirtualBalances = $accountBalances['project_virtual_balances'] ?? [];

        $upcomingCount = $fieldProjects->where('status', 'planning')->count();
        $inProgressCount = $fieldProjects->whereIn('status', ['ongoing', 'review'])->count();
        $completedCount = $fieldProjects->where('status', 'done')->count();
        $activeProjects = $fieldProjects->whereNotIn('status', ['done']);
        $avgProgressRate = $activeProjects->isNotEmpty()
            ? (int) round($activeProjects->avg('progress_percent') ?? 0)
            : ($fieldProjects->isNotEmpty() ? (int) round($fieldProjects->avg('progress_percent') ?? 0) : 0);

        $totalContractValue = 0;
        $totalClientPaid = 0;
        $totalClientReceivable = 0;
        $totalExpenses = 0;
        $totalUnpaidPayables = 0;
        $receivablesByProjectId = [];

        $serializedProjects = $fieldProjects->map(function (Project $p) use (
            $canViewFinancials,
            $projectVirtualBalances,
            &$totalContractValue,
            &$totalClientPaid,
            &$totalClientReceivable,
            &$totalExpenses,
            &$totalUnpaidPayables,
            &$receivablesByProjectId
        ): array {
            $metrics = $canViewFinancials ? $this->finance->computeProjectMetrics($p, $projectVirtualBalances) : null;

            if ($canViewFinancials && $metrics) {
                $totalContractValue += $metrics['contract_value'];
                $totalClientPaid += $metrics['client_paid'];
                $totalClientReceivable += $metrics['client_receivable'];
                $receivablesByProjectId[$p->id] = (int) $metrics['client_receivable'];
                $totalExpenses += $metrics['total_expenses'];
                $totalUnpaidPayables += $metrics['unpaid_payables'];
            }

            return [
                'id' => $p->id,
                'project_code' => $p->resolvedProjectCode(),
                'name' => $p->name,
                'client_name' => $p->client_name,
                'location' => $p->cleanLocation(),
                'project_type' => $p->project_type ?? 'pembangunan',
                'construction_type' => $p->construction_type ?: 'Bangunan',
                'status' => $p->status,
                'progress_percent' => (int) ($p->progress_percent ?? 0),
                'estimated_budget' => $canViewFinancials ? (int) ($p->estimated_budget ?? 0) : null,
                'retention_percent' => $canViewFinancials ? (float) ($p->retention_percent ?? 0) : null,
                'total_expenses' => $canViewFinancials ? ($metrics['total_expenses'] ?? 0) : null,
                'unpaid_payables' => $canViewFinancials ? ($metrics['unpaid_payables'] ?? 0) : null,
                'est_margin' => $canViewFinancials ? ($metrics['est_margin'] ?? 0) : null,
                'est_margin_percent' => $canViewFinancials ? ($metrics['est_margin_percent'] ?? 0) : null,
                'billing_percent' => $canViewFinancials ? ($metrics['billing_percent'] ?? 0) : null,
                'health' => $canViewFinancials ? ($metrics['health'] ?? 'Sehat') : null,
                'start_date' => $p->start_date?->format('Y-m-d'),
                'due_date' => $p->due_date?->format('Y-m-d'),
                'owner_name' => $p->owner?->name ?? 'Tim Lapangan',
            ];
        })->values();

        // Include non-project company receivables/payables for admin KPIs
        $otherReceivables = $canViewFinancials
            ? (int) ConstructionDebt::query()->where('direction', 'receivable')->get()->sum(fn (ConstructionDebt $d): int => $d->remainingAmount())
            : 0;

        $todaySiteVisits = Attendance::query()
            ->whereDate('date', $today)
            ->where('mode', 'site_visit')
            ->count();

        $fieldProjectIds = $fieldProjects->pluck('id');

        $upcomingEvents = CalendarEvent::query()
            ->with('project:id,name')
            ->whereDate('start_at', '>=', $today)
            ->where(function ($q) use ($fieldProjectIds): void {
                $q->where('type', 'site_visit')
                    ->orWhereIn('project_id', $fieldProjectIds);
            })
            ->orderBy('start_at')
            ->take(5)
            ->get()
            ->map(fn (CalendarEvent $ev): array => [
                'id' => $ev->id,
                'title' => $ev->title,
                'type' => $ev->type,
                'time' => $ev->start_at->format('H:i'),
                'date' => $ev->start_at->format('Y-m-d'),
                'project_name' => $ev->project?->name ?? $ev->location ?? 'Lapangan',
            ])
            ->values();

        $recentActivities = ActivityLog::query()
            ->with('user:id,name,photo_url')
            ->latest('created_at')
            ->take(6)
            ->get()
            ->map(fn (ActivityLog $log): array => [
                'id' => $log->id,
                'user_name' => $log->user?->name ?? 'Tim RIM',
                'user_photo_url' => $log->user?->photo_url,
                'description' => $log->description,
                'time_ago' => $log->created_at?->diffForHumans() ?? 'Baru saja',
            ])
            ->values();

        $cashflow12m = $canViewFinancials ? $this->finance->computeCashflow12Months(null) : [];
        $attentionItems = $canViewFinancials ? $this->finance->computeAttentionItems($fieldProjects, true) : [];
        $totalCash = $canViewFinancials ? ($accountBalances['total_cash'] ?? 0) : 0;
        $totalReceivable = $canViewFinancials ? ($totalClientReceivable + $otherReceivables) : 0;
        $runningProfit = $canViewFinancials ? ($totalClientPaid - $totalExpenses) : 0;
        $kpiSparklines = $canViewFinancials
            ? $this->finance->computeDashboardSparklines(
                $fieldProjects,
                $cashflow12m,
                $totalCash,
                $totalReceivable,
                $runningProfit,
                $receivablesByProjectId,
            )
            : ['portfolio' => [], 'cash' => [], 'receivable' => [], 'profit' => []];

        return Inertia::render('Construction/Index', [
            'canViewFinancials' => $canViewFinancials,
            'todayIso' => $today->format('Y-m-d'),
            'stats' => [
                'upcoming_count' => $upcomingCount,
                'in_progress_count' => $inProgressCount,
                'completed_count' => $completedCount,
                'avg_progress_rate' => $avgProgressRate,
                'total_projects' => $fieldProjects->count(),
                'total_contract_value' => $canViewFinancials ? $totalContractValue : 0,
                'total_cash' => $totalCash,
                'total_receivable' => $totalReceivable,
                'running_profit' => $runningProfit,
                'total_unpaid_payables' => $canViewFinancials ? $totalUnpaidPayables : 0,
                'today_site_visits' => $todaySiteVisits,
            ],
            'kpiSparklines' => $kpiSparklines,
            'projects' => $serializedProjects,
            'cashflow12m' => $cashflow12m,
            'attentionItems' => $attentionItems,
            'upcomingEvents' => $upcomingEvents,
            'recentActivities' => $recentActivities,
        ]);
    }

    /**
     * Construction Projects Directory with inline Create Project + Atur Termin modal.
     */
    public function projects(Request $request): Response
    {
        $user = $this->authorizeWorkspace($request);
        $canViewFinancials = $user->isAdmin();
        $fieldProjects = $this->accessibleFieldProjects($user);
        $projectVirtualBalances = $canViewFinancials ? $this->finance->computeAccountBalances()['project_virtual_balances'] : [];

        $totalContractValue = 0;
        $projectIds = $fieldProjects->pluck('id')->all();
        $txByProject = ($canViewFinancials && $projectIds !== [])
            ? ConstructionTransaction::query()
                ->whereIn('project_id', $projectIds)
                ->orderByDesc('transaction_date')
                ->orderByDesc('id')
                ->get(['id', 'project_id', 'ref_no', 'transaction_date', 'type', 'category', 'amount', 'description'])
                ->groupBy('project_id')
            : collect();

        $idMonthsShort = [
            1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
            5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
            9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
        ];

        $projectsData = $fieldProjects->map(function (Project $p) use ($canViewFinancials, $projectVirtualBalances, &$totalContractValue, $txByProject, $idMonthsShort): array {
            $metrics = $canViewFinancials ? $this->finance->computeProjectMetrics($p, $projectVirtualBalances) : null;
            if ($canViewFinancials) {
                $totalContractValue += (int) ($p->estimated_budget ?? 0);
            }

            $materialExpense = (int) ($metrics['expense_by_category']['pembelian_material'] ?? 0);
            $totalExpense = (int) ($metrics['total_expenses'] ?? 0);
            $operationalExpense = max(0, $totalExpense - $materialExpense);

            $recentTimeline = $canViewFinancials
                ? ($txByProject->get($p->id, collect()))
                    ->take(5)
                    ->map(function (ConstructionTransaction $tx) use ($idMonthsShort): array {
                        $tag = match ($tx->category) {
                            'pembayaran_klien' => 'PAYMENT',
                            'pembelian_material' => 'PURCHASE',
                            'gaji_upah', 'kasbon' => 'PAYROLL',
                            'subkon' => 'SUBKON',
                            'sewa_alat' => 'EQUIPMENT',
                            default => 'MUTASI',
                        };
                        $shortDate = $tx->transaction_date
                            ? $tx->transaction_date->format('d').' '.($idMonthsShort[(int) $tx->transaction_date->month] ?? $tx->transaction_date->format('M'))
                            : '-';
                        $catLabel = ConstructionTransaction::CATEGORIES[$tx->category] ?? ucfirst($tx->category);

                        return [
                            'tag' => $tag,
                            'title' => $catLabel,
                            'subtitle' => $tx->description,
                            'amount' => (int) $tx->amount,
                            'short_date' => $shortDate,
                        ];
                    })
                    ->values()
                    ->all()
                : [];

            return [
                'id' => $p->id,
                'project_code' => $p->resolvedProjectCode(),
                'name' => $p->name,
                'client_name' => $p->client_name,
                'client_phone' => $p->client_phone,
                'location' => $p->cleanLocation(),
                'maps_url' => $p->maps_url,
                'google_maps_url' => $p->googleMapsUrl(),
                'cover_image_url' => $p->cover_image_url,
                'project_type' => $p->project_type ?? 'pembangunan',
                'construction_type' => $p->construction_type ?: 'Bangunan',
                'status' => $p->status,
                'progress_percent' => (int) ($p->progress_percent ?? 0),
                'description' => $p->description,
                'terms_count' => $p->constructionClientTerms->count(),
                'estimated_budget' => $canViewFinancials ? (int) ($p->estimated_budget ?? 0) : null,
                'retention_percent' => $canViewFinancials ? (float) ($p->retention_percent ?? 0) : null,
                'billing_percent' => $canViewFinancials ? ($metrics['billing_percent'] ?? 0) : null,
                'total_inflow' => $canViewFinancials ? ($metrics['total_inflow'] ?? 0) : null,
                'total_expenses' => $canViewFinancials ? $totalExpense : null,
                'running_profit' => $canViewFinancials ? ($metrics['running_profit'] ?? 0) : null,
                'material_expense' => $canViewFinancials ? $materialExpense : null,
                'operational_expense' => $canViewFinancials ? $operationalExpense : null,
                'est_margin' => $canViewFinancials ? ($metrics['est_margin'] ?? 0) : null,
                'est_margin_percent' => $canViewFinancials ? ($metrics['est_margin_percent'] ?? 0) : null,
                'health' => $canViewFinancials ? ($metrics['health'] ?? 'Sehat') : null,
                'start_date' => $p->start_date?->format('Y-m-d'),
                'start_date_formatted' => $p->start_date?->translatedFormat('d M Y'),
                'due_date' => $p->due_date?->format('Y-m-d'),
                'due_date_formatted' => $p->due_date?->translatedFormat('d M Y'),
                'owner_id' => $p->owner_id,
                'owner_name' => $p->owner?->name ?? 'Tim Lapangan',
                'members' => $p->members->map(fn (User $m): array => [
                    'id' => $m->id,
                    'name' => $m->name,
                    'photo_url' => $m->photo_url ?: $m->resolvedPortraitUrl(),
                ])->values()->all(),
                'recent_timeline' => $recentTimeline,
            ];
        })->values();

        $pics = User::query()
            ->active()
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (User $u): array => ['id' => $u->id, 'name' => $u->name])
            ->values();

        return Inertia::render('Construction/Projects/Index', [
            'canViewFinancials' => $canViewFinancials,
            'projects' => $projectsData,
            'summary' => [
                'active_count' => $fieldProjects->where('status', 'ongoing')->count(),
                'retention_review_count' => $fieldProjects->whereIn('status', ['retention', 'review'])->count(),
                'done_count' => $fieldProjects->whereIn('status', ['done', 'done_unpaid'])->count(),
                'total_contract_value' => $canViewFinancials ? $totalContractValue : 0,
            ],
            'pics' => $pics,
            'nextProjectCode' => $this->finance->nextCode('projects', 'project_code', 'PRJ', 3),
        ]);
    }

    /**
     * Create a new construction project (with auto PRJ-XXX code, retention %, and inline termins).
     */
    public function storeProject(Request $request): RedirectResponse
    {
        $user = $this->authorizeWorkspace($request, true);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'client_name' => ['required', 'string', 'max:255'],
            'client_phone' => ['nullable', 'string', 'max:64'],
            'location' => ['nullable', 'string', 'max:255'],
            'maps_url' => ['nullable', 'url', 'max:1000'],
            'cover_image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'construction_type' => ['required', 'string', 'max:64'],
            'project_type' => ['nullable', Rule::in(Project::FIELD_TYPES)],
            'owner_id' => ['nullable', 'exists:users,id'],
            'start_date' => ['required', 'date'],
            'due_date' => ['required', 'date', 'after_or_equal:start_date'],
            'estimated_budget' => ['required', 'integer', 'min:0'],
            'retention_percent' => ['nullable', 'numeric', 'min:0', 'max:50'],
            'status' => ['nullable', Rule::in(['planning', 'ongoing', 'review', 'retention', 'done_unpaid', 'on_hold', 'done'])],
            'description' => ['nullable', 'string', 'max:2000'],
            'terms' => ['nullable', 'array'],
            'terms.*.name' => ['required_with:terms', 'string', 'max:120'],
            'terms.*.percentage' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'terms.*.amount' => ['required_with:terms', 'integer', 'min:0'],
            'terms.*.target_date' => ['nullable', 'date'],
            'terms.*.notes' => ['nullable', 'string', 'max:255'],
        ]);

        $coverUrl = $this->finance->storeUpload($request->file('cover_image'), 'cover');
        $normalizedLoc = Project::normalizeLocationAndMaps($validated['location'] ?? null, $validated['maps_url'] ?? null);

        $project = DB::transaction(function () use ($validated, $user, $coverUrl, $normalizedLoc): Project {
            $code = $this->finance->nextCode('projects', 'project_code', 'PRJ', 3);

            $project = Project::query()->create([
                'project_code' => $code,
                'name' => trim($validated['name']),
                'client_name' => trim($validated['client_name']),
                'client_phone' => $validated['client_phone'] ?? null,
                'location' => $normalizedLoc['location'],
                'maps_url' => $normalizedLoc['maps_url'],
                'cover_image_url' => $coverUrl,
                'project_type' => $validated['project_type'] ?? 'pembangunan',
                'construction_type' => $validated['construction_type'],
                'category' => $validated['construction_type'],
                'owner_id' => $validated['owner_id'] ?? $user->id,
                'start_date' => $validated['start_date'],
                'due_date' => $validated['due_date'],
                'estimated_budget' => (int) $validated['estimated_budget'],
                'retention_percent' => (float) ($validated['retention_percent'] ?? 0),
                'status' => $validated['status'] ?? 'ongoing',
                'progress_percent' => 0,
                'description' => $validated['description'] ?? null,
            ]);

            foreach ($validated['terms'] ?? [] as $idx => $term) {
                if ((int) $term['amount'] <= 0) {
                    continue;
                }
                ConstructionClientTerm::query()->create([
                    'project_id' => $project->id,
                    'name' => trim((string) $term['name']),
                    'percentage' => (float) ($term['percentage'] ?? 0),
                    'amount' => (int) $term['amount'],
                    'target_date' => $term['target_date'] ?: null,
                    'notes' => $term['notes'] ?? null,
                    'sort_order' => $idx + 1,
                ]);
            }

            ActivityLog::record(
                action: 'construction_project_created',
                description: "{$user->name} membuat proyek konstruksi baru {$project->name} ({$code})",
                reference: $project,
                user: $user,
            );

            return $project;
        });

        return redirect()
            ->route('construction.projects.show', $project->id)
            ->with('success', "Proyek konstruksi {$project->name} ({$project->project_code}) berhasil dibuat.");
    }

    /**
     * Update basic construction project info, contract value, retention, and timeline from directory modal.
     */
    public function updateProject(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeWorkspace($request, true);
        abort_unless($project->hasFieldSite(), 404);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'client_name' => ['required', 'string', 'max:255'],
            'client_phone' => ['nullable', 'string', 'max:64'],
            'location' => ['nullable', 'string', 'max:255'],
            'maps_url' => ['nullable', 'url', 'max:1000'],
            'construction_type' => ['required', 'string', 'max:64'],
            'owner_id' => ['nullable', 'exists:users,id'],
            'start_date' => ['required', 'date'],
            'due_date' => ['required', 'date', 'after_or_equal:start_date'],
            'estimated_budget' => ['required', 'integer', 'min:0'],
            'retention_percent' => ['nullable', 'numeric', 'min:0', 'max:50'],
            'status' => ['required', Rule::in(['planning', 'ongoing', 'review', 'retention', 'done_unpaid', 'on_hold', 'done'])],
            'progress_percent' => ['nullable', 'integer', 'min:0', 'max:100'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        $normalizedLoc = Project::normalizeLocationAndMaps(
            $validated['location'] ?? null,
            $validated['maps_url'] ?? $project->maps_url,
        );

        $project->update([
            'name' => trim($validated['name']),
            'client_name' => trim($validated['client_name']),
            'client_phone' => $validated['client_phone'] ?? $project->client_phone,
            'location' => $normalizedLoc['location'],
            'maps_url' => $normalizedLoc['maps_url'],
            'construction_type' => $validated['construction_type'],
            'category' => $validated['construction_type'],
            'owner_id' => $validated['owner_id'] ?: $project->owner_id,
            'start_date' => $validated['start_date'],
            'due_date' => $validated['due_date'],
            'estimated_budget' => (int) $validated['estimated_budget'],
            'retention_percent' => (float) ($validated['retention_percent'] ?? 0),
            'status' => $validated['status'],
            'progress_percent' => isset($validated['progress_percent']) ? (int) $validated['progress_percent'] : (int) $project->progress_percent,
            'description' => array_key_exists('description', $validated) ? $validated['description'] : $project->description,
        ]);

        ActivityLog::record(
            action: 'construction_project_updated',
            description: "{$user->name} memperbarui proyek {$project->name} ({$project->resolvedProjectCode()})",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Proyek {$project->name} berhasil diperbarui.");
    }

    /**
     * Quick-update a construction project's status from the directory action menu.
     */
    public function updateProjectStatus(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeWorkspace($request, true);
        abort_unless($project->hasFieldSite(), 404);

        $validated = $request->validate([
            'status' => ['required', Rule::in(['planning', 'ongoing', 'review', 'retention', 'done_unpaid', 'on_hold', 'done'])],
        ]);

        $newStatus = (string) $validated['status'];
        $updates = ['status' => $newStatus];
        if ($newStatus === 'done' && (int) $project->progress_percent < 100) {
            $updates['progress_percent'] = 100;
        }

        $project->update($updates);

        ActivityLog::record(
            action: 'construction_project_status',
            description: "{$user->name} mengubah status proyek {$project->name} ({$project->resolvedProjectCode()}) ke {$newStatus}",
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Status proyek {$project->name} berhasil diperbarui.");
    }

    /**
     * Permanently delete a construction project from the directory action menu.
     */
    public function destroyProject(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeWorkspace($request, true);
        abort_unless($project->hasFieldSite(), 404);

        $name = $project->name;
        $code = $project->resolvedProjectCode();

        DB::transaction(function () use ($project, $user, $name, $code): void {
            ActivityLog::record(
                action: 'construction_project_deleted',
                description: "{$user->name} menghapus proyek {$name} ({$code})",
                reference: null,
                user: $user,
            );
            $project->delete();
        });

        return redirect()->back()->with('success', "Proyek {$name} ({$code}) berhasil dihapus.");
    }

    /**
     * Global Pembelian Material & Bulk Input Nota page.
     */
    public function purchases(Request $request): Response
    {
        $user = $this->authorizeWorkspace($request);
        $canViewFinancials = $user->isAdmin();
        $fieldProjects = $this->accessibleFieldProjects($user);
        $projectIds = $fieldProjects->pluck('id');

        $purchases = ConstructionPurchase::query()
            ->with([
                'project:id,name,project_code',
                'supplier:id,name,code',
                'account:id,name,code',
                'items',
                'debt.payments.account:id,name,code',
                'transaction.account:id,name,code',
            ])
            ->whereIn('project_id', $projectIds)
            ->orderByDesc('purchase_date')
            ->orderByDesc('id')
            ->take(150)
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
                    'project_id' => $p->project_id,
                    'project_code' => $p->project?->resolvedProjectCode() ?? '',
                    'project_name' => $p->project?->name ?? 'Proyek',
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
                    'discount_amount' => (int) $p->discount_amount,
                    'total_amount' => (int) $p->total_amount,
                    'notes' => $p->notes,
                    'receipt_url' => $p->receipt_url,
                    'receipt_urls' => $receiptUrls,
                    'paid_amount' => $paidAmount,
                    'remaining_amount' => $remainingAmount,
                    'payments' => $payments,
                    'items_count' => $p->items->count(),
                    'items' => $p->items->map(fn ($it): array => [
                        'id' => $it->id,
                        'material_name' => $it->material_name,
                        'category' => $it->category,
                        'quantity' => (float) $it->quantity,
                        'unit' => $it->unit,
                        'unit_price' => (int) $it->unit_price,
                        'discount_amount' => (int) $it->discount_amount,
                        'total_price' => (int) $it->total_price,
                    ])->all(),
                ];
            })
            ->values();

        $accountBalanceMap = collect($this->finance->computeAccountBalances()['accounts'])
            ->pluck('balance', 'id');

        $accounts = ConstructionAccount::query()
            ->where('is_active', true)
            ->when(! $canViewFinancials, fn ($q) => $q->where('account_type', 'petty_cash'))
            ->orderBy('account_type')
            ->orderBy('code')
            ->get()
            ->map(fn (ConstructionAccount $a): array => [
                'id' => $a->id,
                'code' => $a->code,
                'name' => $a->name,
                'account_type' => $a->account_type,
                'balance' => (int) ($accountBalanceMap->get($a->id, $a->opening_balance)),
            ])->values();

        return Inertia::render('Construction/Purchases/Index', [
            'canViewFinancials' => $canViewFinancials,
            'todayIso' => Carbon::today()->format('Y-m-d'),
            'projects' => $fieldProjects->map(fn (Project $p): array => [
                'id' => $p->id,
                'code' => $p->resolvedProjectCode(),
                'name' => $p->name,
            ])->values(),
            'suppliers' => ConstructionSupplier::query()->where('is_active', true)->orderBy('name')->get(['id', 'code', 'name', 'category']),
            'materials' => ConstructionMaterial::query()->where('is_active', true)->orderBy('name')->get(['id', 'code', 'name', 'category', 'unit', 'default_price']),
            'accounts' => $accounts,
            'purchases' => $purchases,
        ]);
    }

    /**
     * Store a single POS material purchase (works from both global Purchases and inside Project Hub).
     */
    public function storePurchase(Request $request): RedirectResponse
    {
        $user = $this->authorizeWorkspace($request);

        $validated = $request->validate([
            'project_id' => ['required', 'exists:projects,id'],
            'supplier_id' => ['nullable', 'exists:construction_suppliers,id'],
            'supplier_name' => ['nullable', 'string', 'max:255'],
            'account_id' => ['nullable', 'exists:construction_accounts,id'],
            'purchase_date' => ['required', 'date'],
            'invoice_number' => ['nullable', 'string', 'max:100'],
            'payment_type' => ['required', Rule::in(['cash', 'credit'])],
            'paid_amount' => ['nullable', 'integer', 'min:0'],
            'due_date' => ['nullable', 'date'],
            'discount_type' => ['nullable', Rule::in(['fixed', 'percent'])],
            'discount_value' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'receipt' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'receipts' => ['nullable', 'array', 'max:5'],
            'receipts.*' => ['file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.material_id' => ['nullable', 'exists:construction_materials,id'],
            'items.*.material_name' => ['required', 'string', 'max:255'],
            'items.*.category' => ['nullable', 'string', 'max:64'],
            'items.*.quantity' => ['required', 'numeric', 'gt:0'],
            'items.*.unit' => ['required', 'string', 'max:32'],
            'items.*.unit_price' => ['required', 'integer', 'min:0'],
            'items.*.discount_amount' => ['nullable', 'integer', 'min:0'],
        ]);

        $project = Project::query()->findOrFail((int) $validated['project_id']);
        abort_unless($project->isAccessibleBy($user), 403);

        $paidAmountInput = array_key_exists('paid_amount', $validated) && $validated['paid_amount'] !== null
            ? (int) $validated['paid_amount']
            : null;
        $needsAccount = ($paidAmountInput === null && $validated['payment_type'] === 'cash')
            || ($paidAmountInput !== null && $paidAmountInput > 0);
        if ($needsAccount && empty($validated['account_id'])) {
            return redirect()->back()->withErrors([
                'account_id' => 'Sumber dana (kas/bank) wajib dipilih saat ada nominal pembayaran.',
            ]);
        }

        $receiptUrls = [];
        if ($request->hasFile('receipts')) {
            foreach ((array) $request->file('receipts') as $file) {
                $url = $this->finance->storeUpload($file, 'prc');
                if ($url) {
                    $receiptUrls[] = $url;
                }
            }
        }
        $singleUrl = $this->finance->storeUpload($request->file('receipt'), 'prc');
        if ($singleUrl) {
            array_unshift($receiptUrls, $singleUrl);
        }
        $validated['receipt_urls'] = array_values(array_slice(array_unique($receiptUrls), 0, 5));
        $validated['receipt_url'] = $validated['receipt_urls'][0] ?? null;

        $purchase = $this->finance->recordPurchase($validated, $user->id);

        ActivityLog::record(
            action: 'construction_purchase_created',
            description: "{$user->name} mencatat pembelian {$purchase->ref_no} ({$purchase->supplier_name}) sebesar Rp ".number_format($purchase->total_amount, 0, ',', '.'),
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Pembelian {$purchase->ref_no} berhasil dicatat dan tersinkron ke kas/hutang & material proyek.");
    }

    /**
     * Update an existing purchase (items, totals, receipts, account/due date) cleanly.
     */
    public function updatePurchase(Request $request, ConstructionPurchase $purchase): RedirectResponse
    {
        $user = $this->authorizeWorkspace($request, true);
        $project = $purchase->project;
        abort_unless($project !== null && $project->isAccessibleBy($user), 403);

        $validated = $request->validate([
            'supplier_id' => ['nullable', 'exists:construction_suppliers,id'],
            'supplier_name' => ['nullable', 'string', 'max:255'],
            'account_id' => ['nullable', 'exists:construction_accounts,id'],
            'purchase_date' => ['required', 'date'],
            'invoice_number' => ['nullable', 'string', 'max:100'],
            'due_date' => ['nullable', 'date'],
            'discount_type' => ['nullable', Rule::in(['fixed', 'percent'])],
            'discount_value' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'existing_receipt_urls' => ['nullable', 'array'],
            'existing_receipt_urls.*' => ['string', 'max:500'],
            'receipts' => ['nullable', 'array', 'max:5'],
            'receipts.*' => ['file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.material_id' => ['nullable', 'exists:construction_materials,id'],
            'items.*.material_name' => ['required', 'string', 'max:255'],
            'items.*.category' => ['nullable', 'string', 'max:64'],
            'items.*.quantity' => ['required', 'numeric', 'gt:0'],
            'items.*.unit' => ['required', 'string', 'max:32'],
            'items.*.unit_price' => ['required', 'integer', 'min:0'],
            'items.*.discount_amount' => ['nullable', 'integer', 'min:0'],
        ]);

        $allowedExisting = $purchase->resolvedReceiptUrls();
        $keptExisting = [];
        foreach ((array) ($validated['existing_receipt_urls'] ?? []) as $url) {
            if (in_array($url, $allowedExisting, true) && ! in_array($url, $keptExisting, true)) {
                $keptExisting[] = $url;
            }
        }

        $newUploads = [];
        if ($request->hasFile('receipts')) {
            foreach ((array) $request->file('receipts') as $file) {
                $url = $this->finance->storeUpload($file, 'prc');
                if ($url) {
                    $newUploads[] = $url;
                }
            }
        }

        $validated['receipt_urls'] = array_values(array_slice(array_unique([...$keptExisting, ...$newUploads]), 0, 5));

        $updated = $this->finance->updatePurchase($purchase, $validated, $user->id);

        ActivityLog::record(
            action: 'construction_purchase_updated',
            description: "{$user->name} memperbarui pembelian {$updated->ref_no} ({$updated->supplier_name}) sebesar Rp ".number_format($updated->total_amount, 0, ',', '.'),
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Pembelian {$updated->ref_no} berhasil diperbarui.");
    }

    /**
     * Bulk Input Pembelian ("Satu baris = satu nota") — supports multi-receipt entry in one submit.
     */
    public function storeBulkPurchases(Request $request): RedirectResponse
    {
        $user = $this->authorizeWorkspace($request);

        $validated = $request->validate([
            'rows' => ['required', 'array', 'min:1', 'max:30'],
            'rows.*.project_id' => ['required', 'exists:projects,id'],
            'rows.*.purchase_date' => ['required', 'date'],
            'rows.*.supplier_id' => ['nullable', 'exists:construction_suppliers,id'],
            'rows.*.supplier_name' => ['nullable', 'string', 'max:255'],
            'rows.*.invoice_number' => ['nullable', 'string', 'max:100'],
            'rows.*.material_name' => ['required_without:rows.*.items', 'nullable', 'string', 'max:255'],
            'rows.*.category' => ['nullable', 'string', 'max:64'],
            'rows.*.quantity' => ['nullable', 'numeric', 'gt:0'],
            'rows.*.unit' => ['nullable', 'string', 'max:32'],
            'rows.*.total_amount' => ['required_without:rows.*.items', 'nullable', 'integer', 'min:1'],
            'rows.*.items' => ['nullable', 'array', 'min:1'],
            'rows.*.items.*.material_name' => ['required', 'string', 'max:255'],
            'rows.*.items.*.category' => ['nullable', 'string', 'max:64'],
            'rows.*.items.*.quantity' => ['required', 'numeric', 'gt:0'],
            'rows.*.items.*.unit' => ['required', 'string', 'max:32'],
            'rows.*.items.*.unit_price' => ['required', 'integer', 'min:0'],
            'rows.*.items.*.discount_amount' => ['nullable', 'integer', 'min:0'],
            'rows.*.payment_type' => ['required', Rule::in(['cash', 'credit'])],
            'rows.*.account_id' => ['nullable', 'exists:construction_accounts,id'],
            'rows.*.due_date' => ['nullable', 'date'],
            'rows.*.notes' => ['nullable', 'string', 'max:500'],
            'rows.*.receipt' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        $createdCount = 0;

        DB::transaction(function () use ($validated, $request, $user, &$createdCount): void {
            foreach ($validated['rows'] as $idx => $row) {
                $project = Project::query()->findOrFail((int) $row['project_id']);
                abort_unless($project->isAccessibleBy($user), 403);

                if ($row['payment_type'] === 'cash' && empty($row['account_id'])) {
                    abort(422, 'Baris #'.($idx + 1).': Rekening/Kas wajib dipilih untuk nota Lunas.');
                }

                $receiptFile = $request->file("rows.{$idx}.receipt");
                $receiptUrl = $this->finance->storeUpload($receiptFile, 'bulk_prc');
                $supplierName = trim((string) ($row['supplier_name'] ?? ''));

                if (! empty($row['items']) && is_array($row['items'])) {
                    $itemsPayload = array_values(array_map(static fn (array $it): array => [
                        'material_name' => trim((string) $it['material_name']),
                        'category' => ! empty($it['category']) ? trim((string) $it['category']) : 'Material',
                        'quantity' => max(0.01, (float) $it['quantity']),
                        'unit' => trim((string) ($it['unit'] ?: 'Ls')),
                        'unit_price' => max(0, (int) $it['unit_price']),
                        'discount_amount' => max(0, (int) ($it['discount_amount'] ?? 0)),
                    ], $row['items']));
                } else {
                    $qty = max(0.01, (float) ($row['quantity'] ?? 1));
                    $total = (int) ($row['total_amount'] ?? 0);
                    $unitPrice = (int) round($total / $qty);

                    $itemsPayload = [[
                        'material_name' => trim((string) ($row['material_name'] ?? 'Material')),
                        'category' => $row['category'] ?? 'Material',
                        'quantity' => $qty,
                        'unit' => $row['unit'] ?? 'Ls',
                        'unit_price' => $unitPrice,
                        'discount_amount' => 0,
                    ]];
                }

                $this->finance->recordPurchase([
                    'project_id' => $project->id,
                    'supplier_id' => $row['supplier_id'] ?? null,
                    'supplier_name' => $supplierName !== '' ? $supplierName : 'Supplier',
                    'account_id' => $row['account_id'] ?? null,
                    'purchase_date' => $row['purchase_date'],
                    'invoice_number' => $row['invoice_number'] ?? null,
                    'payment_type' => $row['payment_type'],
                    'due_date' => $row['due_date'] ?? null,
                    'discount_type' => 'fixed',
                    'discount_value' => 0,
                    'notes' => $row['notes'] ?? null,
                    'receipt_url' => $receiptUrl,
                    'receipt_urls' => $receiptUrl ? [$receiptUrl] : [],
                    'items' => $itemsPayload,
                ], $user->id);

                $createdCount++;
            }
        });

        return redirect()->back()->with('success', "{$createdCount} nota pembelian berhasil disimpan sekaligus.");
    }

    /**
     * Delete a purchase and reverse its linked transaction/debt.
     */
    public function destroyPurchase(Request $request, ConstructionPurchase $purchase): RedirectResponse
    {
        $user = $this->authorizeWorkspace($request, true);
        $ref = $purchase->ref_no;
        $this->finance->deletePurchase($purchase);

        ActivityLog::record(
            action: 'construction_purchase_deleted',
            description: "{$user->name} menghapus pembelian material {$ref}",
            user: $user,
        );

        return redirect()->back()->with('success', "Pembelian {$ref} berhasil dihapus dan mutasi/hutang terkait sudah dibatalkan.");
    }

    /**
     * Company-wide Keuangan & Virtual Ring-Fencing (Rincian Saldo Kantor vs Proyek).
     */
    public function finance(Request $request): Response
    {
        $user = $this->authorizeWorkspace($request, true);
        $balances = $this->finance->computeAccountBalances();
        $cashflow12m = $this->finance->computeCashflow12Months(null);
        $fieldProjects = $this->accessibleFieldProjects($user);

        $clientReceivables = 0;
        foreach ($fieldProjects as $proj) {
            $metrics = $this->finance->computeProjectMetrics($proj, $balances['project_virtual_balances']);
            $clientReceivables += (int) $metrics['client_receivable'];
        }

        $otherReceivables = (int) ConstructionDebt::query()
            ->where('direction', 'receivable')
            ->get()
            ->sum(fn (ConstructionDebt $debt): int => $debt->remainingAmount());

        $pendingReceivables = $clientReceivables + $otherReceivables;

        $unpaidPayables = (int) ConstructionDebt::query()
            ->where('direction', 'payable')
            ->get()
            ->sum(fn (ConstructionDebt $debt): int => $debt->remainingAmount());

        $netCashPosition = (int) $balances['total_cash'] - $unpaidPayables;
        $cashflowSparkline = array_slice($cashflow12m, -6);

        $transactions = ConstructionTransaction::query()
            ->with(['account:id,code,name,account_type', 'targetAccount:id,code,name', 'project:id,name,project_code', 'targetProject:id,name,project_code'])
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->take(200)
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
                'project_id' => $tx->project_id,
                'project_code' => $tx->project ? $tx->project->resolvedProjectCode() : 'CMPNY',
                'project_label' => $tx->project ? $tx->project->resolvedProjectCode().' · '.$tx->project->name : 'CMPNY · Kantor',
                'target_project_label' => $tx->targetProject ? $tx->targetProject->resolvedProjectCode().' · '.$tx->targetProject->name : null,
                'source_type' => $tx->source_type,
            ])
            ->values();

        return Inertia::render('Construction/Finance/Index', [
            'todayIso' => Carbon::today()->format('Y-m-d'),
            'summary' => [
                'total_cash' => $balances['total_cash'],
                'bank_cash' => $balances['bank_cash'],
                'petty_cash' => $balances['petty_cash'],
                'company_virtual_balance' => $balances['company_virtual_balance'],
                'pending_receivables' => $pendingReceivables,
                'unpaid_payables' => $unpaidPayables,
                'net_cash_position' => $netCashPosition,
                'cashflow_sparkline' => $cashflowSparkline,
            ],
            'accounts' => $balances['accounts'],
            'transactions' => $transactions,
            'cashflow12m' => $cashflow12m,
            'categories' => ConstructionTransaction::CATEGORIES,
            'projects' => $fieldProjects->map(fn (Project $p): array => [
                'id' => $p->id,
                'code' => $p->resolvedProjectCode(),
                'name' => $p->name,
            ])->values(),
        ]);
    }

    /**
     * Store a manual Bank/Kas transaction, Transfer, Top-Up Kas Lapangan, or Virtual Alokasi Dana.
     */
    public function storeTransaction(Request $request): RedirectResponse
    {
        $user = $this->authorizeWorkspace($request);

        $validated = $request->validate([
            'type' => ['required', Rule::in(['income', 'expense', 'transfer', 'allocation'])],
            'account_id' => ['required', 'exists:construction_accounts,id'],
            'target_account_id' => ['required_if:type,transfer', 'nullable', 'exists:construction_accounts,id'],
            'project_id' => ['nullable', 'exists:projects,id'],
            'target_project_id' => ['nullable', 'exists:projects,id'],
            'transaction_date' => ['required', 'date'],
            'category' => ['required', 'string', 'max:64'],
            'amount' => ['required', 'integer', 'min:1'],
            'description' => ['required', 'string', 'max:255'],
            'receipt' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        if (! $user->isAdmin()) {
            $account = ConstructionAccount::query()->findOrFail((int) $validated['account_id']);
            abort_unless($account->account_type === 'petty_cash' && $validated['type'] === 'expense', 403);
            if (! empty($validated['project_id'])) {
                $proj = Project::query()->findOrFail((int) $validated['project_id']);
                abort_unless($proj->isAccessibleBy($user), 403);
            }
        }

        $validated['receipt_url'] = $this->finance->storeUpload($request->file('receipt'), 'tx');
        $tx = $this->finance->recordTransaction($validated, $user->id);

        ActivityLog::record(
            action: 'construction_transaction_created',
            description: "{$user->name} mencatat mutasi {$tx->ref_no} ({$tx->type}): {$tx->description}",
            user: $user,
        );

        return redirect()->back()->with('success', "Mutasi {$tx->ref_no} berhasil dicatat.");
    }

    /**
     * Delete a manual ledger transaction (system-linked transactions must be removed from their source).
     */
    public function destroyTransaction(Request $request, ConstructionTransaction $transaction): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        if ($transaction->source_type !== null) {
            return redirect()->back()->with('error', 'Mutasi otomatis dari Pembelian / Pembayaran Klien / Hutang harus dihapus dari modul sumbernya agar pembukuan tetap sinkron.');
        }

        $ref = $transaction->ref_no;
        $transaction->delete();

        return redirect()->back()->with('success', "Mutasi {$ref} berhasil dihapus.");
    }

    /**
     * Company-wide Hutang & Piutang Konstruksi page.
     */
    public function debts(Request $request): Response
    {
        $user = $this->authorizeWorkspace($request, true);
        $fieldProjects = $this->accessibleFieldProjects($user);
        $fieldProjects->load([
            'constructionClientTerms.payments',
            'constructionClientPayments.term:id,name',
            'constructionClientPayments.account:id,name,code',
        ]);

        // Ensure any previously created SPK without a linked debt row is synced.
        $linkedSubcontractIds = ConstructionDebt::query()
            ->where('source_type', 'subcontract')
            ->whereNotNull('source_id')
            ->pluck('source_id')
            ->map(fn ($id): int => (int) $id)
            ->all();

        $unlinkedSubcontracts = ConstructionSubcontract::query()
            ->whereIn('status', ['active', 'completed'])
            ->where('contract_value', '>', 0)
            ->when(! empty($linkedSubcontractIds), fn ($q) => $q->whereNotIn('id', $linkedSubcontractIds))
            ->get();

        if ($unlinkedSubcontracts->isNotEmpty()) {
            $phase3 = app(ConstructionPhase3Service::class);
            foreach ($unlinkedSubcontracts as $unlinkedSpk) {
                $phase3->syncSubcontractDebt($unlinkedSpk, $user->id);
            }
        }

        $balances = $this->finance->computeAccountBalances();
        $projectVirtualBalances = $balances['project_virtual_balances'];
        $today = Carbon::today();
        $soon = $today->copy()->addDays(7);

        $idMonthsShort = [
            1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
            5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
            9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
        ];
        $idMonthsFull = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
        ];

        $totalClientReceivable = 0;
        $clientReceivables = [];
        $projectOptions = $fieldProjects->map(function (Project $p) use ($projectVirtualBalances, $today, $idMonthsShort, $idMonthsFull, &$totalClientReceivable, &$clientReceivables): array {
            $projectCode = $p->resolvedProjectCode();
            $metrics = $this->finance->computeProjectMetrics($p, $projectVirtualBalances);
            $contractValue = (int) $metrics['contract_value'];
            $clientPaid = (int) $metrics['client_paid'];
            $clientReceivable = (int) $metrics['client_receivable'];
            $totalClientReceivable += $clientReceivable;

            if ($contractValue > 0 || $clientPaid > 0) {
                $sortedTerms = $p->constructionClientTerms
                    ->sortBy([['sort_order', 'asc'], ['id', 'asc']])
                    ->values();

                $dueDate = $p->due_date
                    ?: $sortedTerms->first(fn (ConstructionClientTerm $t): bool => $t->remainingAmount() > 0 && $t->target_date !== null)?->target_date
                    ?: $sortedTerms->last(fn (ConstructionClientTerm $t): bool => $t->target_date !== null)?->target_date;

                $dueFull = $dueDate
                    ? $dueDate->format('j').' '.($idMonthsFull[(int) $dueDate->month] ?? $dueDate->format('F')).' '.$dueDate->format('Y')
                    : null;

                $sortedPayments = $p->constructionClientPayments
                    ->sortBy([['payment_date', 'asc'], ['id', 'asc']])
                    ->values();

                $firstPayDate = $sortedPayments->first()?->payment_date;
                $refDate = $firstPayDate ?: ($p->start_date ?: $p->created_at ?: $today);
                $invoiceRef = sprintf('INV-%s-%04d', $refDate->format('my'), $p->id);

                $clientReceivables[] = [
                    'project_id' => $p->id,
                    'project_code' => $projectCode,
                    'project_name' => $p->name,
                    'invoice_ref' => $invoiceRef,
                    'client_name' => $p->client_name ?: 'Klien Proyek',
                    'reference_number' => null,
                    'contract_value' => $contractValue,
                    'paid_amount' => $clientPaid,
                    'remaining_amount' => $clientReceivable,
                    'status' => $clientPaid <= 0 ? 'unpaid' : ($clientReceivable <= 0 ? 'paid' : 'partial'),
                    'due_date' => $dueDate?->format('Y-m-d'),
                    'due_date_formatted' => $dueFull,
                    'days_until_due' => $dueDate ? (int) $today->diffInDays($dueDate, false) : null,
                    'is_overdue' => $clientReceivable > 0 && $dueDate !== null && $dueDate->lt($today),
                    'transaction_date' => $refDate->format('Y-m-d'),
                    'transaction_date_slash' => $refDate->format('j/n/Y'),
                    'terms' => $sortedTerms->map(function (ConstructionClientTerm $t) use ($idMonthsShort): array {
                        $tDate = $t->target_date;
                        $tFmt = $tDate
                            ? $tDate->format('j').' '.($idMonthsShort[(int) $tDate->month] ?? $tDate->format('M')).' '.$tDate->format('Y')
                            : null;

                        return [
                            'id' => $t->id,
                            'name' => $t->name,
                            'amount' => (int) $t->amount,
                            'paid_amount' => $t->paidAmount(),
                            'remaining_amount' => $t->remainingAmount(),
                            'target_date_formatted' => $tFmt,
                            'status' => $t->computedStatus(),
                        ];
                    })->all(),
                    'payments' => $sortedPayments->map(function ($cp) use ($idMonthsShort): array {
                        $cpDate = $cp->payment_date;
                        $cpFmt = $cpDate
                            ? $cpDate->format('j').' '.($idMonthsShort[(int) $cpDate->month] ?? $cpDate->format('M')).' '.$cpDate->format('Y')
                            : '-';

                        return [
                            'id' => $cp->id,
                            'ref_no' => $cp->ref_no,
                            'payment_date' => $cpFmt,
                            'payment_date_iso' => $cpDate?->format('Y-m-d') ?? '',
                            'term_name' => $cp->term?->name ?? '-',
                            'amount' => (int) $cp->amount,
                            'account_name' => $cp->account?->name,
                            'reference_number' => $cp->reference_number,
                            'notes' => $cp->notes,
                            'proof_url' => $cp->proof_url,
                        ];
                    })->all(),
                ];
            }

            return [
                'id' => $p->id,
                'code' => $projectCode,
                'name' => $p->name,
                'client_name' => $p->client_name,
                'client_receivable' => $clientReceivable,
            ];
        })->values();

        $debts = ConstructionDebt::query()
            ->with(['project:id,name,project_code', 'supplier:id,name,code', 'payments.account:id,name,code'])
            ->orderByRaw('CASE WHEN paid_amount < total_amount THEN 0 ELSE 1 END')
            ->orderBy('due_date')
            ->orderByDesc('id')
            ->get();

        $purchaseSourceIds = $debts->where('source_type', 'purchase')->pluck('source_id')->filter()->values();
        $subcontractSourceIds = $debts->where('source_type', 'subcontract')->pluck('source_id')->filter()->values();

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

        $totalPayable = 0;
        $totalReceivable = 0;
        $dueSoonCount = 0;
        $byCategory = ['supplier' => 0, 'subkon' => 0, 'sewa_alat' => 0, 'pinjaman' => 0];

        $formattedDebts = $debts->map(function (ConstructionDebt $d) use ($today, $soon, $purchasesById, $subcontractsById, $idMonthsShort, &$totalPayable, &$totalReceivable, &$dueSoonCount, &$byCategory): array {
            $rem = $d->remainingAmount();
            $isOverdue = $rem > 0 && $d->due_date && $d->due_date->lt($today);
            $isDueSoon = $rem > 0 && $d->due_date && $d->due_date->lte($soon);

            if ($d->direction === 'payable') {
                $totalPayable += $rem;
                if ($isDueSoon) {
                    $dueSoonCount++;
                }
                if (array_key_exists($d->category, $byCategory)) {
                    $byCategory[$d->category] += $rem;
                }
            } else {
                $totalReceivable += $rem;
            }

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

            $projectCode = $d->project ? $d->project->resolvedProjectCode() : 'Kantor';
            $projectName = $d->project ? $d->project->name : 'Kantor (Umum)';

            return [
                'id' => $d->id,
                'ref_no' => $d->ref_no,
                'project_id' => $d->project_id,
                'project_code' => $projectCode,
                'project_name' => $projectName,
                'project_label' => $d->project ? $projectCode.' · '.$projectName : 'Kantor (Umum)',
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
                'is_overdue' => $isOverdue,
                'total_amount' => (int) $d->total_amount,
                'paid_amount' => (int) $d->paid_amount,
                'remaining_amount' => $rem,
                'status' => $d->computedStatus(),
                'notes' => $d->notes,
                'source_items' => $sourceItems,
                'source_terms' => $sourceTerms,
                'payments' => $paymentRows,
            ];
        })->values();

        return Inertia::render('Construction/Debts/Index', [
            'todayIso' => $today->format('Y-m-d'),
            'summary' => [
                'total_payable' => $totalPayable,
                'total_receivable' => $totalReceivable,
                'total_client_receivable' => $totalClientReceivable,
                'net' => $totalReceivable - $totalPayable,
                'due_soon_count' => $dueSoonCount,
                'by_category' => $byCategory,
            ],
            'debts' => $formattedDebts,
            'clientReceivables' => $clientReceivables,
            'projects' => $projectOptions,
            'suppliers' => ConstructionSupplier::query()->where('is_active', true)->orderBy('name')->get(['id', 'code', 'name', 'category']),
            'accounts' => ConstructionAccount::query()->where('is_active', true)->orderBy('account_type')->orderBy('code')->get(['id', 'code', 'name', 'account_type']),
        ]);
    }

    /**
     * Store a manual payable or receivable entry.
     */
    public function storeDebt(Request $request): RedirectResponse
    {
        $user = $this->authorizeWorkspace($request, true);

        $validated = $request->validate([
            'project_id' => ['nullable', 'exists:projects,id'],
            'direction' => ['required', Rule::in(['payable', 'receivable'])],
            'category' => ['required', Rule::in(['supplier', 'subkon', 'sewa_alat', 'pinjaman', 'lainnya'])],
            'record_mode' => ['nullable', Rule::in(['cash_in', 'opening'])],
            'account_id' => ['required_if:record_mode,cash_in', 'nullable', 'exists:construction_accounts,id'],
            'supplier_id' => ['nullable', 'exists:construction_suppliers,id'],
            'counterparty_name' => ['nullable', 'string', 'max:255'],
            'reference_number' => ['nullable', 'string', 'max:100'],
            'transaction_date' => ['required', 'date'],
            'due_date' => ['nullable', 'date'],
            'total_amount' => ['required', 'integer', 'min:1'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $debt = $this->finance->recordDebt($validated, $user->id);

        return redirect()->back()->with('success', "Catatan {$debt->ref_no} ({$debt->counterparty_name}) berhasil disimpan.");
    }

    /**
     * Record a partial or full payment against a payable/receivable.
     */
    public function storeDebtPayment(Request $request, ConstructionDebt $debt): RedirectResponse
    {
        $user = $this->authorizeWorkspace($request, true);

        $validated = $request->validate([
            'account_id' => ['required', 'exists:construction_accounts,id'],
            'payment_date' => ['required', 'date'],
            'amount' => ['required', 'integer', 'min:1'],
            'reference_number' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:500'],
            'proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        if ($debt->remainingAmount() <= 0) {
            return redirect()->back()->with('error', 'Catatan hutang/piutang ini sudah lunas.');
        }

        $validated['proof_url'] = $this->finance->storeUpload($request->file('proof'), 'debtpay');
        $payment = $this->finance->recordDebtPayment($debt, $validated, $user->id);

        ActivityLog::record(
            action: 'construction_debt_payment',
            description: "{$user->name} mencatat pembayaran {$debt->ref_no} sebesar Rp ".number_format($payment->amount, 0, ',', '.'),
            user: $user,
        );

        return redirect()->back()->with('success', "Pembayaran {$debt->ref_no} sebesar Rp ".number_format($payment->amount, 0, ',', '.').' berhasil dicatat & masuk Mutasi Bank.');
    }

    /**
     * Delete a single installment payment from a debt and reverse its ledger transaction.
     */
    public function destroyDebtPayment(
        Request $request,
        ConstructionDebt $debt,
        ConstructionDebtPayment $payment,
    ): RedirectResponse {
        $user = $this->authorizeWorkspace($request, true);
        abort_unless($payment->debt_id === $debt->id, 404);

        $amountFormatted = number_format((int) $payment->amount, 0, ',', '.');
        $this->finance->deleteDebtPayment($debt, $payment);

        ActivityLog::record(
            action: 'construction_debt_payment_deleted',
            description: "{$user->name} membatalkan cicilan {$debt->ref_no} sebesar Rp {$amountFormatted}",
            user: $user,
        );

        return redirect()->back()->with('success', "Riwayat pembayaran {$debt->ref_no} sebesar Rp {$amountFormatted} berhasil dihapus.");
    }

    /**
     * Delete a manual debt entry (only if no payments recorded and not auto-generated from purchase).
     */
    public function destroyDebt(Request $request, ConstructionDebt $debt): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        if ($debt->source_type === 'purchase') {
            return redirect()->back()->with('error', 'Hutang ini terhubung ke nota Pembelian Material. Hapus dari menu Pembelian agar stok & pembukuan tetap sinkron.');
        }

        if ($debt->source_type === 'equipment_rental') {
            return redirect()->back()->with('error', 'Hutang ini terhubung ke transaksi Sewa Alat. Hapus dari tab Sewa Alat di dalam proyek agar pembukuan tetap sinkron.');
        }

        if ($debt->payments()->exists()) {
            return redirect()->back()->with('error', 'Hutang/piutang yang sudah memiliki riwayat cicilan tidak dapat dihapus.');
        }

        $ref = $debt->ref_no;
        DB::transaction(function () use ($debt): void {
            ConstructionTransaction::query()
                ->where('source_type', 'debt_loan')
                ->where('source_id', $debt->id)
                ->delete();
            $debt->delete();
        });

        return redirect()->back()->with('success', "Catatan {$ref} berhasil dihapus.");
    }

    /**
     * Master Data Konstruksi (Accounts, Suppliers, Material Catalog).
     */
    public function masterData(Request $request): Response
    {
        $user = $this->authorizeWorkspace($request, true);
        $balances = $this->finance->computeAccountBalances();
        $fieldProjects = $this->accessibleFieldProjects($user);

        $clients = $fieldProjects
            ->groupBy(fn (Project $p): string => strtolower(trim((string) $p->client_name)))
            ->map(function (Collection $group): array {
                /** @var Project $first */
                $first = $group->first();

                return [
                    'name' => $first->client_name,
                    'phone' => $group->pluck('client_phone')->filter()->first(),
                    'location' => $group->map(fn (Project $p): ?string => $p->cleanLocation())->filter()->first(),
                    'projects_count' => $group->count(),
                    'total_contract' => (int) $group->sum(fn (Project $p): int => (int) ($p->estimated_budget ?? 0)),
                ];
            })
            ->sortByDesc('total_contract')
            ->values();

        return Inertia::render('Construction/MasterData/Index', [
            'accounts' => $balances['accounts'],
            'suppliers' => ConstructionSupplier::query()
                ->withCount(['purchases', 'debts'])
                ->orderBy('code')
                ->get(),
            'materials' => ConstructionMaterial::query()
                ->orderBy('category')
                ->orderBy('name')
                ->get(),
            'equipments' => ConstructionEquipment::query()
                ->withCount('rentals')
                ->orderBy('code')
                ->get(),
            'workers' => ConstructionWorker::query()
                ->with(['projectAssignments' => fn ($q) => $q->where('is_active', true)->with('project:id,project_code,name')])
                ->withCount('projectAssignments')
                ->orderBy('code')
                ->get()
                ->map(function (ConstructionWorker $w): array {
                    $activeCodes = $w->projectAssignments
                        ->map(fn ($pa): ?string => $pa->project?->resolvedProjectCode())
                        ->filter()
                        ->values()
                        ->all();

                    return [
                        'id' => $w->id,
                        'code' => $w->code,
                        'name' => $w->name,
                        'role_type' => $w->role_type,
                        'specialty' => $w->specialty,
                        'phone' => $w->phone,
                        'id_number' => $w->id_number,
                        'address' => $w->address,
                        'daily_rate' => (int) $w->daily_rate,
                        'overtime_hourly_rate' => (int) $w->overtime_hourly_rate,
                        'pay_cycle' => $w->pay_cycle ?: 'daily',
                        'employment_type' => $w->employment_type ?: 'harian',
                        'ptkp_status' => $w->ptkp_status,
                        'bank_name' => $w->bank_name,
                        'bank_account' => $w->bank_account,
                        'bank_account_holder' => $w->bank_account_holder,
                        'is_active' => (bool) $w->is_active,
                        'notes' => $w->notes,
                        'project_assignments_count' => (int) $w->project_assignments_count,
                        'active_project_codes' => $activeCodes,
                        'placement_status' => count($activeCodes) > 0 ? 'assigned' : 'standby',
                    ];
                })->values(),
            'clients' => $clients,
            'projects' => $fieldProjects->map(fn (Project $p): array => [
                'id' => $p->id,
                'code' => $p->resolvedProjectCode(),
                'name' => $p->name,
                'client_name' => $p->client_name,
                'location' => $p->cleanLocation(),
                'construction_type' => $p->construction_type ?: 'Bangunan',
                'status' => $p->status,
                'estimated_budget' => (int) ($p->estimated_budget ?? 0),
                'due_date' => $p->due_date?->format('Y-m-d'),
            ])->values(),
        ]);
    }

    /**
     * One-click starter master data (Bank Utama, Kas Lapangan, & common building materials).
     */
    public function seedDefaults(Request $request): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        if (! ConstructionAccount::query()->exists()) {
            ConstructionAccount::query()->create([
                'code' => 'BNK-0001',
                'name' => 'Bank BNI — CV RIM Projects',
                'account_type' => 'bank',
                'bank_name' => 'Bank BNI',
                'account_number' => '1852963974',
                'account_holder' => 'CV RIM PROJECTS',
                'opening_balance' => 0,
                'is_active' => true,
            ]);
            ConstructionAccount::query()->create([
                'code' => 'KAS-0001',
                'name' => 'Kas Lapangan (Petty Cash)',
                'account_type' => 'petty_cash',
                'opening_balance' => 0,
                'is_active' => true,
            ]);
        }

        if (! ConstructionSupplier::query()->exists()) {
            ConstructionSupplier::query()->create([
                'code' => 'SUP-001',
                'name' => 'TB Material Utama (Umum)',
                'category' => 'material',
                'is_active' => true,
            ]);
        }

        if (! ConstructionMaterial::query()->exists()) {
            $starters = [
                ['Semen Portland 50kg', 'Struktur', 'Sak', 72000],
                ['Pasir Beton / Cor', 'Struktur', 'm³', 350000],
                ['Batu Split 1/2', 'Struktur', 'm³', 380000],
                ['Besi Beton 10mm SNI', 'Struktur', 'Batang', 78000],
                ['Besi Beton 12mm SNI', 'Struktur', 'Batang', 112000],
                ['Bata Ringan / Hebel 10cm', 'Dinding', 'm³', 680000],
                ['Mortar Perekat Hebel 40kg', 'Dinding', 'Sak', 95000],
                ['Cat Tembok Interior 25kg', 'Finishing', 'Pail', 650000],
                ['Granit Tile 60x60', 'Finishing', 'Dus', 185000],
                ['Pipa PVC AW 3 inch', 'Plumbing', 'Batang', 145000],
            ];

            foreach ($starters as $idx => [$name, $cat, $unit, $price]) {
                ConstructionMaterial::query()->create([
                    'code' => 'ITM-'.str_pad((string) ($idx + 1), 3, '0', STR_PAD_LEFT),
                    'name' => $name,
                    'category' => $cat,
                    'unit' => $unit,
                    'default_price' => $price,
                    'is_active' => true,
                ]);
            }
        }

        if (! ConstructionWorker::query()->exists()) {
            $starterWorkers = [
                ['WRK-001', 'Mandor Utama', 'mandor', 'Koordinasi Lapangan', 220000, 30000],
                ['WRK-002', 'Tukang Batu', 'tukang', 'Struktur & Pasangan', 175000, 25000],
                ['WRK-003', 'Tukang Kayu & Besi', 'tukang', 'Bekisting & Pembesian', 180000, 25000],
                ['WRK-004', 'Kenek / Pembantu', 'kenek', 'Umum', 130000, 20000],
            ];

            foreach ($starterWorkers as [$code, $name, $roleType, $specialty, $dailyRate, $overtimeRate]) {
                ConstructionWorker::query()->create([
                    'code' => $code,
                    'name' => $name,
                    'role_type' => $roleType,
                    'specialty' => $specialty,
                    'daily_rate' => $dailyRate,
                    'overtime_hourly_rate' => $overtimeRate,
                    'is_active' => true,
                ]);
            }
        }

        if (! ConstructionEquipment::query()->exists()) {
            $starterEquipments = [
                ['ALT-001', 'Molen Beton 350L', 'Mesin & Generator', 'Unit', 'Kapasitas 350 liter · Penggerak diesel', 'rental', 250000],
                ['ALT-002', 'Vibrator Cor Beton', 'Alat Ringan', 'Unit', 'Selang 4m · Elektrik/Bensin', 'rental', 120000],
                ['ALT-003', 'Scaffolding Set 1.7m', 'Scaffolding & Perancah', 'Set', '2 Mainframe + 2 Crossbrace + Join pin', 'rental', 45000],
                ['ALT-004', 'Stamper Kodok', 'Alat Berat', 'Unit', 'Pemadat tanah/paving 5.5 HP', 'rental', 200000],
            ];

            foreach ($starterEquipments as [$code, $name, $cat, $unit, $spec, $owner, $rate]) {
                ConstructionEquipment::query()->create([
                    'code' => $code,
                    'name' => $name,
                    'category' => $cat,
                    'unit' => $unit,
                    'specification' => $spec,
                    'ownership_type' => $owner,
                    'default_daily_rate' => $rate,
                    'is_active' => true,
                ]);
            }
        }

        return redirect()->back()->with('success', 'Master data awal (Rekening Bank, Kas Lapangan, Supplier, Material, Pekerja & Alat dasar) berhasil disiapkan.');
    }

    public function storeAccount(Request $request): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'account_type' => ['required', Rule::in(['bank', 'petty_cash'])],
            'instrument_type' => ['nullable', Rule::in(['bank', 'ewallet', 'cash'])],
            'card_color' => ['nullable', 'string', 'max:32'],
            'bank_name' => ['nullable', 'string', 'max:100'],
            'account_number' => ['nullable', 'string', 'max:64'],
            'account_holder' => ['nullable', 'string', 'max:255'],
            'opening_balance' => ['nullable', 'integer'],
            'project_id' => ['nullable', 'exists:projects,id'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $prefix = $validated['account_type'] === 'petty_cash' ? 'KAS' : 'BNK';
        $code = $this->finance->nextCode('construction_accounts', 'code', $prefix, 4);
        $instrumentType = $validated['instrument_type'] ?? ($validated['account_type'] === 'petty_cash' ? 'cash' : 'bank');

        ConstructionAccount::query()->create([
            'code' => $code,
            'name' => trim($validated['name']),
            'account_type' => $validated['account_type'],
            'instrument_type' => $instrumentType,
            'card_color' => $validated['card_color'] ?? null,
            'bank_name' => $validated['bank_name'] ?? null,
            'account_number' => $validated['account_number'] ?? null,
            'account_holder' => $validated['account_holder'] ?? null,
            'opening_balance' => (int) ($validated['opening_balance'] ?? 0),
            'project_id' => $validated['project_id'] ?: null,
            'is_active' => true,
            'notes' => $validated['notes'] ?? null,
        ]);

        return redirect()->back()->with('success', "Rekening / Kas {$code} berhasil ditambahkan.");
    }

    public function updateAccount(Request $request, ConstructionAccount $account): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'account_type' => ['nullable', Rule::in(['bank', 'petty_cash'])],
            'instrument_type' => ['nullable', Rule::in(['bank', 'ewallet', 'cash'])],
            'card_color' => ['nullable', 'string', 'max:32'],
            'bank_name' => ['nullable', 'string', 'max:100'],
            'account_number' => ['nullable', 'string', 'max:64'],
            'account_holder' => ['nullable', 'string', 'max:255'],
            'opening_balance' => ['nullable', 'integer'],
            'project_id' => ['nullable', 'exists:projects,id'],
            'is_active' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $account->update([
            'name' => trim($validated['name']),
            'account_type' => $validated['account_type'] ?? $account->account_type,
            'instrument_type' => $validated['instrument_type'] ?? $account->instrument_type,
            'card_color' => array_key_exists('card_color', $validated) ? $validated['card_color'] : $account->card_color,
            'bank_name' => $validated['bank_name'] ?? null,
            'account_number' => $validated['account_number'] ?? null,
            'account_holder' => $validated['account_holder'] ?? null,
            'opening_balance' => (int) ($validated['opening_balance'] ?? $account->opening_balance),
            'project_id' => array_key_exists('project_id', $validated) ? ($validated['project_id'] ?: null) : $account->project_id,
            'is_active' => $validated['is_active'] ?? $account->is_active,
            'notes' => $validated['notes'] ?? null,
        ]);

        return redirect()->back()->with('success', "Rekening {$account->code} berhasil diperbarui.");
    }

    public function mergeAccount(Request $request, ConstructionAccount $account): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        $validated = $request->validate([
            'target_account_id' => ['required', 'integer', 'exists:construction_accounts,id'],
            'include_opening_balance' => ['nullable', 'boolean'],
        ]);

        $targetId = (int) $validated['target_account_id'];
        if ($targetId === $account->id) {
            return redirect()->back()->with('error', 'Rekening tujuan tidak boleh sama dengan rekening asal.');
        }

        $target = ConstructionAccount::query()->findOrFail($targetId);
        $sourceCode = $account->code;
        $sourceName = $account->name;
        $includeOpening = (bool) ($validated['include_opening_balance'] ?? false);

        DB::transaction(function () use ($account, $target, $includeOpening): void {
            DB::table('construction_transactions')->where('account_id', $account->id)->update(['account_id' => $target->id]);
            DB::table('construction_transactions')->where('target_account_id', $account->id)->update(['target_account_id' => $target->id]);
            DB::table('construction_client_payments')->where('account_id', $account->id)->update(['account_id' => $target->id]);
            DB::table('construction_purchases')->where('account_id', $account->id)->update(['account_id' => $target->id]);
            DB::table('construction_debt_payments')->where('account_id', $account->id)->update(['account_id' => $target->id]);
            DB::table('construction_worker_advances')->where('account_id', $account->id)->update(['account_id' => $target->id]);
            DB::table('construction_wage_payrolls')->where('account_id', $account->id)->update(['account_id' => $target->id]);
            DB::table('construction_subcontract_payments')->where('account_id', $account->id)->update(['account_id' => $target->id]);
            DB::table('construction_equipment_rentals')->where('account_id', $account->id)->update(['account_id' => $target->id]);

            if ($includeOpening && (int) $account->opening_balance !== 0) {
                $target->update([
                    'opening_balance' => (int) $target->opening_balance + (int) $account->opening_balance,
                ]);
            }

            $account->delete();
        });

        return redirect()->back()->with(
            'success',
            "Semua mutasi dari {$sourceCode} ({$sourceName}) berhasil digabungkan ke {$target->code} ({$target->name})."
        );
    }

    public function destroyAccount(Request $request, ConstructionAccount $account): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        if ($account->transactions()->exists()) {
            return redirect()->back()->with('error', 'Rekening yang sudah memiliki mutasi tidak dapat dihapus. Nonaktifkan saja.');
        }

        $code = $account->code;
        $account->delete();

        return redirect()->back()->with('success', "Rekening {$code} berhasil dihapus.");
    }

    public function storeSupplier(Request $request): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'category' => ['required', Rule::in(['material', 'subkon', 'alat', 'logistik', 'lainnya'])],
            'contact_person' => ['nullable', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:64'],
            'address' => ['nullable', 'string', 'max:500'],
            'bank_name' => ['nullable', 'string', 'max:100'],
            'bank_account' => ['nullable', 'string', 'max:64'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $code = $this->finance->nextCode('construction_suppliers', 'code', 'SUP', 3);

        ConstructionSupplier::query()->create([
            'code' => $code,
            ...$validated,
            'name' => trim($validated['name']),
            'is_active' => true,
        ]);

        return redirect()->back()->with('success', "Supplier {$code} berhasil ditambahkan.");
    }

    public function updateSupplier(Request $request, ConstructionSupplier $supplier): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'category' => ['required', Rule::in(['material', 'subkon', 'alat', 'logistik', 'lainnya'])],
            'contact_person' => ['nullable', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:64'],
            'address' => ['nullable', 'string', 'max:500'],
            'bank_name' => ['nullable', 'string', 'max:100'],
            'bank_account' => ['nullable', 'string', 'max:64'],
            'is_active' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $supplier->update([
            ...$validated,
            'name' => trim($validated['name']),
        ]);

        return redirect()->back()->with('success', "Supplier {$supplier->code} berhasil diperbarui.");
    }

    public function destroySupplier(Request $request, ConstructionSupplier $supplier): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);
        $code = $supplier->code;
        $supplier->delete();

        return redirect()->back()->with('success', "Supplier {$code} berhasil dihapus.");
    }

    public function storeMaterial(Request $request): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'category' => ['required', 'string', 'max:64'],
            'unit' => ['required', 'string', 'max:32'],
            'default_price' => ['nullable', 'integer', 'min:0'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $code = $this->finance->nextCode('construction_materials', 'code', 'ITM', 3);

        ConstructionMaterial::query()->create([
            'code' => $code,
            'name' => trim($validated['name']),
            'category' => trim($validated['category']),
            'unit' => trim($validated['unit']),
            'default_price' => (int) ($validated['default_price'] ?? 0),
            'is_active' => true,
            'notes' => $validated['notes'] ?? null,
        ]);

        return redirect()->back()->with('success', "Material {$code} berhasil ditambahkan.");
    }

    public function updateMaterial(Request $request, ConstructionMaterial $material): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'category' => ['required', 'string', 'max:64'],
            'unit' => ['required', 'string', 'max:32'],
            'default_price' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $material->update([
            'name' => trim($validated['name']),
            'category' => trim($validated['category']),
            'unit' => trim($validated['unit']),
            'default_price' => (int) ($validated['default_price'] ?? 0),
            'is_active' => $validated['is_active'] ?? $material->is_active,
            'notes' => $validated['notes'] ?? null,
        ]);

        return redirect()->back()->with('success', "Material {$material->code} berhasil diperbarui.");
    }

    public function destroyMaterial(Request $request, ConstructionMaterial $material): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);
        $code = $material->code;
        $material->delete();

        return redirect()->back()->with('success', "Material {$code} berhasil dihapus.");
    }

    public function storeWorker(Request $request): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'role_type' => ['required', Rule::in(array_keys(ConstructionWorker::ROLE_TYPES))],
            'specialty' => ['nullable', 'string', 'max:100'],
            'phone' => ['nullable', 'string', 'max:64'],
            'id_number' => ['nullable', 'string', 'max:64'],
            'address' => ['nullable', 'string', 'max:500'],
            'daily_rate' => ['required', 'integer', 'min:0'],
            'overtime_hourly_rate' => ['nullable', 'integer', 'min:0'],
            'pay_cycle' => ['nullable', Rule::in(array_keys(ConstructionWorker::PAY_CYCLES))],
            'employment_type' => ['nullable', Rule::in(array_keys(ConstructionWorker::EMPLOYMENT_TYPES))],
            'ptkp_status' => ['nullable', Rule::in(ConstructionWorker::PTKP_OPTIONS)],
            'bank_name' => ['nullable', 'string', 'max:100'],
            'bank_account' => ['nullable', 'string', 'max:64'],
            'bank_account_holder' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $code = $this->finance->nextCode('construction_workers', 'code', 'WRK', 3);

        ConstructionWorker::query()->create([
            'code' => $code,
            'name' => trim($validated['name']),
            'role_type' => $validated['role_type'],
            'specialty' => isset($validated['specialty']) ? trim((string) $validated['specialty']) : null,
            'phone' => $validated['phone'] ?? null,
            'id_number' => $validated['id_number'] ?? null,
            'address' => $validated['address'] ?? null,
            'daily_rate' => (int) $validated['daily_rate'],
            'overtime_hourly_rate' => (int) ($validated['overtime_hourly_rate'] ?? 0),
            'pay_cycle' => $validated['pay_cycle'] ?? 'daily',
            'employment_type' => $validated['employment_type'] ?? 'harian',
            'ptkp_status' => ! empty($validated['ptkp_status']) ? $validated['ptkp_status'] : null,
            'bank_name' => $validated['bank_name'] ?? null,
            'bank_account' => $validated['bank_account'] ?? null,
            'bank_account_holder' => $validated['bank_account_holder'] ?? null,
            'is_active' => true,
            'notes' => $validated['notes'] ?? null,
        ]);

        return redirect()->back()->with('success', "Pekerja {$code} berhasil ditambahkan.");
    }

    public function updateWorker(Request $request, ConstructionWorker $worker): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'role_type' => ['required', Rule::in(array_keys(ConstructionWorker::ROLE_TYPES))],
            'specialty' => ['nullable', 'string', 'max:100'],
            'phone' => ['nullable', 'string', 'max:64'],
            'id_number' => ['nullable', 'string', 'max:64'],
            'address' => ['nullable', 'string', 'max:500'],
            'daily_rate' => ['required', 'integer', 'min:0'],
            'overtime_hourly_rate' => ['nullable', 'integer', 'min:0'],
            'pay_cycle' => ['nullable', Rule::in(array_keys(ConstructionWorker::PAY_CYCLES))],
            'employment_type' => ['nullable', Rule::in(array_keys(ConstructionWorker::EMPLOYMENT_TYPES))],
            'ptkp_status' => ['nullable', Rule::in(ConstructionWorker::PTKP_OPTIONS)],
            'bank_name' => ['nullable', 'string', 'max:100'],
            'bank_account' => ['nullable', 'string', 'max:64'],
            'bank_account_holder' => ['nullable', 'string', 'max:120'],
            'is_active' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $worker->update([
            'name' => trim($validated['name']),
            'role_type' => $validated['role_type'],
            'specialty' => isset($validated['specialty']) ? trim((string) $validated['specialty']) : null,
            'phone' => $validated['phone'] ?? null,
            'id_number' => $validated['id_number'] ?? null,
            'address' => $validated['address'] ?? null,
            'daily_rate' => (int) $validated['daily_rate'],
            'overtime_hourly_rate' => (int) ($validated['overtime_hourly_rate'] ?? 0),
            'pay_cycle' => $validated['pay_cycle'] ?? $worker->pay_cycle ?? 'daily',
            'employment_type' => $validated['employment_type'] ?? $worker->employment_type ?? 'harian',
            'ptkp_status' => array_key_exists('ptkp_status', $validated) ? ($validated['ptkp_status'] ?: null) : $worker->ptkp_status,
            'bank_name' => $validated['bank_name'] ?? null,
            'bank_account' => $validated['bank_account'] ?? null,
            'bank_account_holder' => $validated['bank_account_holder'] ?? null,
            'is_active' => $validated['is_active'] ?? $worker->is_active,
            'notes' => $validated['notes'] ?? null,
        ]);

        return redirect()->back()->with('success', "Data pekerja {$worker->code} berhasil diperbarui.");
    }

    public function destroyWorker(Request $request, ConstructionWorker $worker): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        if ($worker->attendances()->exists() || $worker->advances()->exists() || $worker->payrollItems()->exists()) {
            return redirect()->back()->with('error', 'Pekerja yang sudah memiliki riwayat absensi, kasbon, atau upah tidak dapat dihapus. Nonaktifkan saja.');
        }

        $code = $worker->code;
        $worker->delete();

        return redirect()->back()->with('success', "Pekerja {$code} berhasil dihapus.");
    }

    public function storeEquipment(Request $request): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'category' => ['required', 'string', 'max:64'],
            'unit' => ['required', 'string', 'max:32'],
            'specification' => ['nullable', 'string', 'max:255'],
            'ownership_type' => ['nullable', Rule::in(array_keys(ConstructionEquipment::OWNERSHIP_TYPES))],
            'default_daily_rate' => ['nullable', 'integer', 'min:0'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $code = $this->finance->nextCode('construction_equipments', 'code', 'ALT', 3);

        ConstructionEquipment::query()->create([
            'code' => $code,
            'name' => trim($validated['name']),
            'category' => trim($validated['category']),
            'unit' => trim($validated['unit']),
            'specification' => ! empty($validated['specification']) ? trim((string) $validated['specification']) : null,
            'ownership_type' => $validated['ownership_type'] ?? 'rental',
            'default_daily_rate' => (int) ($validated['default_daily_rate'] ?? 0),
            'is_active' => true,
            'notes' => $validated['notes'] ?? null,
        ]);

        return redirect()->back()->with('success', "Alat / Equipment {$code} berhasil ditambahkan.");
    }

    public function updateEquipment(Request $request, ConstructionEquipment $equipment): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'category' => ['required', 'string', 'max:64'],
            'unit' => ['required', 'string', 'max:32'],
            'specification' => ['nullable', 'string', 'max:255'],
            'ownership_type' => ['nullable', Rule::in(array_keys(ConstructionEquipment::OWNERSHIP_TYPES))],
            'default_daily_rate' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $equipment->update([
            'name' => trim($validated['name']),
            'category' => trim($validated['category']),
            'unit' => trim($validated['unit']),
            'specification' => array_key_exists('specification', $validated) ? (! empty($validated['specification']) ? trim((string) $validated['specification']) : null) : $equipment->specification,
            'ownership_type' => $validated['ownership_type'] ?? $equipment->ownership_type,
            'default_daily_rate' => (int) ($validated['default_daily_rate'] ?? 0),
            'is_active' => $validated['is_active'] ?? $equipment->is_active,
            'notes' => $validated['notes'] ?? null,
        ]);

        return redirect()->back()->with('success', "Data alat {$equipment->code} berhasil diperbarui.");
    }

    public function destroyEquipment(Request $request, ConstructionEquipment $equipment): RedirectResponse
    {
        $this->authorizeWorkspace($request, true);

        if ($equipment->rentals()->exists()) {
            return redirect()->back()->with('error', 'Alat yang sudah memiliki riwayat sewa tidak dapat dihapus. Nonaktifkan saja.');
        }

        $code = $equipment->code;
        $equipment->delete();

        return redirect()->back()->with('success', "Alat {$code} berhasil dihapus.");
    }
}
