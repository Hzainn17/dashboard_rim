<?php

namespace App\Http\Middleware;

use App\Models\ActivityLog;
use App\Models\Attendance;
use App\Models\DailyTask;
use App\Models\LeaveRequest;
use App\Models\OfficeSetting;
use App\Models\Overtime;
use App\Models\Project;
use App\Models\User;
use App\Services\ConstructionFinanceService;
use App\Services\IndonesianHolidayService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user()?->load('employee');
        $todayAtt = $user
            ? Attendance::query()
                ->where('user_id', $user->id)
                ->whereDate('date', Carbon::today())
                ->first()
            : null;

        $activeOvertime = $user
            ? Overtime::query()
                ->with('project:id,name')
                ->where('user_id', $user->id)
                ->where('status', 'active')
                ->latest('start_at')
                ->first()
            : null;

        $todayOvertime = $user
            ? Overtime::query()
                ->with('project:id,name')
                ->where('user_id', $user->id)
                ->whereDate('start_at', Carbon::today())
                ->whereIn('status', ['active', 'pending', 'approved'])
                ->latest('start_at')
                ->first()
            : null;

        $hasLeaveToday = $user
            ? LeaveRequest::query()
                ->where('user_id', $user->id)
                ->whereIn('type', ['izin', 'cuti', 'sakit'])
                ->whereDate('start_date', '<=', Carbon::today())
                ->whereDate('end_date', '>=', Carbon::today())
                ->where('status', 'approved')
                ->exists()
            : false;

        $todayHoliday = IndonesianHolidayService::attendanceHolidayForDate(Carbon::today());

        $approvedWfhToday = $user
            ? LeaveRequest::query()
                ->where('user_id', $user->id)
                ->where('type', 'wfh')
                ->whereDate('start_date', '<=', Carbon::today())
                ->whereDate('end_date', '>=', Carbon::today())
                ->where('status', 'approved')
                ->latest('approved_at')
                ->first()
            : null;

        $pendingWfhToday = $user && ! $approvedWfhToday
            ? LeaveRequest::query()
                ->where('user_id', $user->id)
                ->where('type', 'wfh')
                ->whereDate('start_date', '<=', Carbon::today())
                ->whereDate('end_date', '>=', Carbon::today())
                ->where('status', 'pending')
                ->exists()
            : false;

        $todayLatePermit = $user
            ? LeaveRequest::query()
                ->where('user_id', $user->id)
                ->where('type', 'izin_terlambat')
                ->whereDate('start_date', '<=', Carbon::today())
                ->whereDate('end_date', '>=', Carbon::today())
                ->whereIn('status', ['approved', 'pending'])
                ->orderByRaw("CASE WHEN status = 'approved' THEN 0 ELSE 1 END")
                ->latest('created_at')
                ->first()
            : null;

        $unclosedPastAtt = $user
            ? Attendance::query()
                ->where('user_id', $user->id)
                ->whereDate('date', '<', Carbon::today())
                ->whereNotNull('check_in_at')
                ->where(function ($q): void {
                    $q->whereNull('check_out_at')
                        ->orWhere('is_auto_closed', true);
                })
                ->latest('date')
                ->first()
            : null;

        $cooldownMinutes = Schema::hasTable('office_settings')
            ? (OfficeSetting::current()->overtime_cooldown_minutes ?? 60)
            : 60;
        $elapsedSeconds = 0;
        $cooldownRemainingSeconds = $cooldownMinutes * 60;
        $effectiveCheckInAt = $todayAtt?->effectiveCheckInAt();
        if ($todayAtt?->check_in_at && $effectiveCheckInAt) {
            if ($todayAtt->check_out_at) {
                $elapsedSeconds = $todayAtt->actual_work_minutes !== null
                    ? $todayAtt->actual_work_minutes * 60
                    : max(0, (int) $effectiveCheckInAt->diffInSeconds($todayAtt->check_out_at, false));

                $secondsSinceCheckout = max(0, (int) $todayAtt->check_out_at->diffInSeconds(now()));
                $cooldownRemainingSeconds = max(0, ($cooldownMinutes * 60) - $secondsSinceCheckout);
            } else {
                $elapsedSeconds = max(0, (int) $effectiveCheckInAt->diffInSeconds(now(), false));
            }
        }

        $officeSetting = Schema::hasTable('office_settings')
            ? OfficeSetting::current()
            : null;

        return [
            ...parent::share($request),
            'studio' => [
                'name' => $officeSetting?->office_name ?: config('app.name'),
                'logo_url' => $officeSetting?->company_logo_url ?: '/rim-projects-logo.png',
            ],
            'auth' => [
                'user' => $user,
                'portraitUrl' => $user?->resolvedPortraitUrl(),
                'hasStudioCutout' => $user ? $user->hasStudioCutoutPortrait() : false,
                'todayAttendance' => $todayAtt ? [
                    'id' => $todayAtt->id,
                    'mode' => $todayAtt->mode,
                    'is_weekend' => (bool) $todayAtt->is_weekend,
                    'status' => $todayAtt->status,
                    'check_in_at' => $todayAtt->check_in_at?->toIso8601String(),
                    'effective_check_in_at' => $effectiveCheckInAt?->toIso8601String(),
                    'check_out_at' => $todayAtt->check_out_at?->toIso8601String(),
                    'elapsed_seconds' => $elapsedSeconds,
                    'cooldown_remaining_seconds' => $cooldownRemainingSeconds,
                    'target_work_minutes' => $todayAtt->target_work_minutes ?: ($user?->dailyTargetWorkMinutes($todayAtt->date) ?? 540),
                    'site_visit_project_id' => $todayAtt->site_visit_project_id,
                    'site_visit_photo_url' => $todayAtt->site_visit_photo_url,
                    'notes' => $todayAtt->notes,
                ] : null,
                'activeOvertime' => $activeOvertime ? [
                    'id' => $activeOvertime->id,
                    'project_id' => $activeOvertime->project_id,
                    'project_name' => $activeOvertime->project?->name ?? 'Proyek Studio',
                    'task_description' => $activeOvertime->task_description,
                    'start_at' => $activeOvertime->start_at->toIso8601String(),
                    'elapsed_seconds' => max(0, (int) $activeOvertime->start_at->diffInSeconds(now())),
                    'status' => $activeOvertime->status,
                ] : null,
                'todayOvertime' => $todayOvertime ? [
                    'id' => $todayOvertime->id,
                    'project_id' => $todayOvertime->project_id,
                    'project_name' => $todayOvertime->project?->name ?? 'Proyek Studio',
                    'task_description' => $todayOvertime->task_description,
                    'start_time' => $todayOvertime->start_at->format('H:i'),
                    'end_time' => $todayOvertime->end_at?->format('H:i'),
                    'duration_minutes' => $todayOvertime->duration_minutes,
                    'status' => $todayOvertime->status,
                ] : null,
                'hasLeaveToday' => $hasLeaveToday,
                'todayHoliday' => $todayHoliday,
                'approvedWfhToday' => $approvedWfhToday ? [
                    'id' => $approvedWfhToday->id,
                    'reason' => $approvedWfhToday->reason,
                    'start_date' => $approvedWfhToday->start_date->format('Y-m-d'),
                    'end_date' => $approvedWfhToday->end_date->format('Y-m-d'),
                ] : null,
                'pendingWfhToday' => $pendingWfhToday,
                'todayLatePermit' => $todayLatePermit ? [
                    'id' => $todayLatePermit->id,
                    'estimated_arrival_time' => $todayLatePermit->estimated_arrival_time,
                    'late_compensation_mode' => $todayLatePermit->late_compensation_mode,
                    'status' => $todayLatePermit->status,
                    'reason' => $todayLatePermit->reason,
                ] : null,
                'secondsUntilCheckInOpen' => 0,
                'workType' => $user?->employee?->work_type ?? 'kantor',
                'isFreelancer' => $user ? $user->isFreelancer() : false,
                'canManagePlanningDocuments' => $user ? $user->canManagePlanningDocuments() : false,
                'targetWorkHours' => $user ? $user->dailyTargetWorkHours() : 9,
                'targetWorkMinutes' => $user ? $user->dailyTargetWorkMinutes() : 540,
                'unclosedPastAttendance' => $unclosedPastAtt ? [
                    'id' => $unclosedPastAtt->id,
                    'date' => $unclosedPastAtt->date->format('Y-m-d'),
                    'date_formatted' => $unclosedPastAtt->date->format('d M Y'),
                    'check_in_time' => $unclosedPastAtt->check_in_at?->format('H:i'),
                    'target_time' => $unclosedPastAtt->check_in_at
                        ? Attendance::effectiveWorkStart($unclosedPastAtt->check_in_at)->addMinutes($unclosedPastAtt->target_work_minutes ?: ($user?->dailyTargetWorkMinutes($unclosedPastAtt->date) ?? 540))->format('H:i')
                        : ($user?->isFieldWorker()
                            ? ($unclosedPastAtt->date->isSaturday() ? '14:00' : '16:00')
                            : '17:00'),
                ] : null,
            ],
            'notifications' => $user && ! $request->is('konstruksi*') ? $this->buildNotifications($user) : [],
            'constructionNotifications' => fn (): ?array => ($user && $user->isAdmin() && $request->is('konstruksi*'))
                ? $this->buildConstructionNotifications($user)
                : null,
            'sidebarBadges' => fn (): array => $user ? $this->buildSidebarBadges($user) : [
                'approvals' => 0,
                'daily_reviews' => 0,
            ],
            'siteVisitProjects' => fn (): array => $user && Schema::hasColumn('projects', 'project_type')
                ? Project::siteVisitOptionsFor($user)
                : [],
            'todayUnfinishedDailyTasks' => fn (): array => $user && Schema::hasTable('daily_tasks')
                ? DailyTask::query()
                    ->with(['project:id,name'])
                    ->where('user_id', $user->id)
                    ->forDate(Carbon::today())
                    ->whereIn('status', ['in_progress', 'review'])
                    ->orderBy('id')
                    ->get()
                    ->map(fn (DailyTask $t): array => [
                        'id' => $t->id,
                        'title' => $t->title,
                        'status' => $t->status,
                        'notes' => $t->notes,
                        'project_name' => $t->project?->name,
                    ])
                    ->values()
                    ->all()
                : [],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ];
    }

    /**
     * Build persistent database-backed notifications for the header bell menu.
     *
     * @return array<int, array{id: int, title: string, time: string, unread: bool, url: string|null}>
     */
    private function buildNotifications(User $user): array
    {
        $query = ActivityLog::query()
            ->where('action', 'not like', 'construction%')
            ->where('action', 'not like', 'field%')
            ->latest('id');

        if (! $user->isSuperAdmin()) {
            $query->whereNotIn('action', [
                'payroll.generated',
                'payroll.item_updated',
                'payroll.finalized',
                'payroll.paid',
                'employee.created',
                'employee.updated',
                'employee.status_toggled',
                'employee.deleted',
                'settings.updated',
                'construction.contract_updated',
            ]);
        }

        if (! $user->canManagePlanningDocuments()) {
            $query->where('action', 'not like', 'planning_document.%');
        }

        if (! $user->isAdmin()) {
            $query->where(function ($sub) use ($user): void {
                $sub->where('user_id', $user->id)
                    ->orWhere('action', 'like', 'calendar.%');
            });
        }

        $readAt = $user->notifications_read_at;

        return $query
            ->limit(8)
            ->get()
            ->map(function (ActivityLog $log) use ($user, $readAt): array {
                $action = $log->action ?? '';
                $url = match (true) {
                    str_starts_with($action, 'payroll.') => $user->isSuperAdmin() ? route('payroll.index') : route('my-profile.index'),
                    str_starts_with($action, 'employee.') => $user->isSuperAdmin() ? route('employees.index') : route('dashboard'),
                    str_starts_with($action, 'project.') => route('projects.index'),
                    str_starts_with($action, 'field_project.'), str_starts_with($action, 'construction.') => route('projects.field'),
                    str_starts_with($action, 'daily_task.') => route('daily-tasks.index'),
                    str_starts_with($action, 'calendar.') => route('calendar.index'),
                    str_starts_with($action, 'attendance.'), str_starts_with($action, 'leave.'), str_starts_with($action, 'overtime.') => $user->isSuperAdmin() ? route('attendance.approvals') : route('attendance.index'),
                    default => route('dashboard'),
                };

                $isUnread = $readAt
                    ? ($log->created_at?->gt($readAt) ?? false)
                    : true;

                return [
                    'id' => $log->id,
                    'title' => $log->description,
                    'time' => $log->created_at?->diffForHumans() ?? 'Baru saja',
                    'unread' => $isUnread,
                    'url' => $url,
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Build notifications strictly scoped to RIM Konstruksi (overdue/due-soon alerts + construction logs).
     *
     * @return array{
     *     alerts: list<array{id: string, kind: string, severity: string, title: string, subtitle: string, amount: int, url: string}>,
     *     activities: list<array{id: int, title: string, time: string, unread: bool, url: string}>
     * }
     */
    private function buildConstructionNotifications(User $user): array
    {
        $fieldProjects = Schema::hasTable('projects')
            ? Project::query()
                ->whereIn('project_type', Project::FIELD_TYPES)
                ->get(['id', 'name', 'client_name', 'project_code'])
            : collect();

        $alerts = Schema::hasTable('construction_debts') && Schema::hasTable('construction_client_terms')
            ? app(ConstructionFinanceService::class)->computeAttentionItems($fieldProjects, true)
            : [];

        $readAt = $user->construction_notifications_read_at;

        $activities = ActivityLog::query()
            ->where(function ($q): void {
                $q->where('action', 'like', 'construction%')
                    ->orWhere('action', 'like', 'field%');
            })
            ->latest('id')
            ->limit(8)
            ->get()
            ->map(function (ActivityLog $log) use ($readAt): array {
                $action = (string) ($log->action ?? '');
                $refId = $log->reference_id;

                $url = match (true) {
                    $action === 'construction_project_created' => $refId
                        ? route('construction.projects.show', $refId)
                        : route('construction.projects.index'),
                    in_array($action, ['construction_purchase_created', 'construction_purchase_updated'], true) => $refId
                        ? route('construction.projects.show', ['project' => $refId, 'tab' => 'purchases'])
                        : route('construction.purchases.index'),
                    $action === 'construction_purchase_deleted' => route('construction.purchases.index'),
                    in_array($action, ['construction_materials_imported', 'construction_material_import_updated'], true) => $refId
                        ? route('construction.projects.show', ['project' => $refId, 'tab' => 'inventory'])
                        : route('construction.projects.index'),
                    str_starts_with($action, 'construction_subcontract_') => $refId
                        ? route('construction.projects.show', ['project' => $refId, 'tab' => 'subcontractors'])
                        : route('construction.projects.index'),
                    str_starts_with($action, 'construction_equipment_') => $refId
                        ? route('construction.projects.show', ['project' => $refId, 'tab' => 'equipment'])
                        : route('construction.projects.index'),
                    str_starts_with($action, 'construction_daily_report_') => $refId
                        ? route('construction.projects.show', ['project' => $refId, 'tab' => 'daily-reports'])
                        : route('construction.projects.index'),
                    $action === 'construction_transaction_created' => route('construction.finance.index'),
                    $action === 'construction_debt_payment' => route('construction.debts.index'),
                    $action === 'construction_client_payment' => $refId
                        ? route('construction.projects.show', ['project' => $refId, 'tab' => 'payments'])
                        : route('construction.projects.index'),
                    default => route('construction.index'),
                };

                $isUnread = $readAt
                    ? ($log->created_at?->gt($readAt) ?? false)
                    : true;

                return [
                    'id' => $log->id,
                    'title' => $log->description,
                    'time' => $log->created_at?->diffForHumans() ?? 'Baru saja',
                    'unread' => $isUnread,
                    'url' => $url,
                ];
            })
            ->values()
            ->all();

        return [
            'alerts' => $alerts,
            'activities' => $activities,
        ];
    }

    /**
     * Build live pending approval & review counts for sidebar badges.
     *
     * @return array{approvals: int, daily_reviews: int}
     */
    private function buildSidebarBadges(User $user): array
    {
        $approvals = 0;

        if ($user->isSuperAdmin()) {
            $siteVisitOrWeekendPending = Attendance::query()
                ->where(function ($q): void {
                    $q->where('site_visit_status', 'pending')
                        ->orWhere('compensation_status', 'pending');
                })
                ->count();

            $leavePending = LeaveRequest::query()
                ->where('status', 'pending')
                ->count();

            $overtimePending = Overtime::query()
                ->where('status', 'pending')
                ->count();

            $adjustmentPending = Attendance::query()
                ->where('adjustment_status', 'pending')
                ->count();

            $approvals = $siteVisitOrWeekendPending + $leavePending + $overtimePending + $adjustmentPending;
        }

        $dailyReviews = 0;

        if ($user->isDivisionLead() && Schema::hasTable('daily_tasks')) {
            $reviewQuery = DailyTask::query()
                ->forDate(Carbon::today())
                ->where('status', 'review');

            if (! $user->isSuperAdmin()) {
                $userDept = $user->employee?->department ?: 'Perencanaan';
                $reviewQuery
                    ->where(function ($q): void {
                        $q->whereNull('review_target')
                            ->orWhere('review_target', '!=', 'owner');
                    })
                    ->whereHas('user.employee', fn ($q) => $q->where('department', $userDept));
            }

            $dailyReviews = $reviewQuery->count();
        }

        return [
            'approvals' => $approvals,
            'daily_reviews' => $dailyReviews,
        ];
    }
}
