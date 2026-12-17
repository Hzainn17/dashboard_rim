<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Models\ActivityLog;
use App\Models\Attendance;
use App\Models\DailyTask;
use App\Models\LeaveRequest;
use App\Models\OfficeSetting;
use App\Models\Overtime;
use App\Models\Project;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Display the main studio dashboard.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $today = Carbon::today();

        $totalEmployees = User::query()
            ->where('is_active', true)
            ->where('role', '!=', UserRole::SuperAdmin)
            ->whereDoesntHave('employee', fn ($q) => $q->where('employment_status', 'freelance'))
            ->count();

        $officePresentCount = Attendance::query()
            ->whereDate('date', $today)
            ->where('mode', 'office')
            ->whereIn('status', ['hadir', 'kurang_jam'])
            ->whereHas('user', fn ($q) => $q->where('is_active', true)->where('role', '!=', UserRole::SuperAdmin))
            ->distinct('user_id')
            ->count('user_id');

        $wfhCount = Attendance::query()
            ->whereDate('date', $today)
            ->where('mode', 'wfh')
            ->whereIn('status', ['hadir', 'kurang_jam'])
            ->whereHas('user', fn ($q) => $q->where('is_active', true)->where('role', '!=', UserRole::SuperAdmin))
            ->distinct('user_id')
            ->count('user_id');

        $presentCount = $officePresentCount + $wfhCount;

        $siteVisitCount = Attendance::query()
            ->whereDate('date', $today)
            ->where('mode', 'site_visit')
            ->whereHas('user', fn ($q) => $q->where('is_active', true)->where('role', '!=', UserRole::SuperAdmin))
            ->distinct('user_id')
            ->count('user_id');

        $activeStatuses = ['planning', 'ongoing', 'review', 'retention'];

        $activeProjectsCount = Project::query()
            ->whereIn('status', $activeStatuses)
            ->count();

        $surveyProjectsCount = Project::query()
            ->where('status', 'survey')
            ->count();

        $urgentProjects = Project::query()
            ->whereIn('status', $activeStatuses)
            ->whereNotNull('due_date')
            ->where('due_date', '<=', Carbon::now()->addDays(7))
            ->orderBy('due_date')
            ->get(['id', 'name']);

        $urgentProjectsCount = $urgentProjects->count();
        $urgentProjectNames = $urgentProjects->take(2)->pluck('name')->implode(' · ');

        $userProjectTypes = $user->isFieldWorker()
            ? Project::FIELD_TYPES
            : ['perencanaan'];

        $myActiveProjects = Project::query()
            ->whereIn('status', $activeStatuses)
            ->when(! $user->isAdmin(), fn ($q) => $q->whereIn('project_type', $userProjectTypes))
            ->where(function ($q) use ($user): void {
                $q->where('owner_id', $user->id)
                    ->orWhereHas('members', fn ($mq) => $mq->where('users.id', $user->id));
            })
            ->orderBy('due_date')
            ->get(['id', 'name']);

        $todayAttendance = Attendance::query()
            ->where('user_id', $user->id)
            ->whereDate('date', $today)
            ->first();

        $myWeekWorkMinutes = (int) Attendance::query()
            ->where('user_id', $user->id)
            ->whereBetween('date', [$today->copy()->startOfWeek(), $today->copy()->endOfWeek()])
            ->sum('actual_work_minutes');

        if ($todayAttendance && $todayAttendance->check_in_at && ! $todayAttendance->check_out_at && $todayAttendance->actual_work_minutes === null) {
            $myWeekWorkMinutes += max(0, (int) $todayAttendance->check_in_at->diffInMinutes(now()));
        }

        $myOvertimeMinutes = (int) Overtime::query()
            ->where('user_id', $user->id)
            ->whereMonth('start_at', $today->month)
            ->whereYear('start_at', $today->year)
            ->whereIn('status', ['pending', 'approved'])
            ->sum('duration_minutes');

        $myMonthAttendanceDays = Attendance::query()
            ->where('user_id', $user->id)
            ->whereMonth('date', $today->month)
            ->whereYear('date', $today->year)
            ->whereIn('status', ['hadir', 'kurang_jam', 'site_visit', 'ganti_hari'])
            ->count();

        $metrics = [
            'present_count' => $presentCount,
            'total_employees' => $totalEmployees,
            'site_visit_count' => $siteVisitCount,
            'active_projects_count' => $activeProjectsCount,
            'survey_projects_count' => $surveyProjectsCount,
            'urgent_projects_count' => $urgentProjectsCount,
            'urgent_project_names' => $urgentProjectNames ?: 'Tidak ada deadline mendesak',
            'my_active_projects_count' => $myActiveProjects->count(),
            'my_active_project_names' => $myActiveProjects->take(2)->pluck('name')->implode(' · ') ?: 'Belum ada proyek',
            'my_week_work_hours' => round($myWeekWorkMinutes / 60, 1),
            'my_overtime_hours' => round($myOvertimeMinutes / 60, 1),
            'my_month_attendance_days' => $myMonthAttendanceDays,
        ];

        $projectsQuery = Project::query()
            ->with(['owner:id,name', 'members:id,name,role,photo_url,portrait_url', 'stages'])
            ->whereIn('status', $activeStatuses);

        if (! $user->isAdmin()) {
            $projectsQuery
                ->whereIn('project_type', $userProjectTypes)
                ->where(function ($q) use ($user): void {
                    $q->where('owner_id', $user->id)
                        ->orWhereHas('members', fn ($mq) => $mq->where('users.id', $user->id));
                });
        }

        $allActiveProjects = $projectsQuery
            ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END, due_date ASC')
            ->get();

        $projects = $allActiveProjects
            ->take(4)
            ->map(function (Project $project) use ($today) {
                $daysLeft = $project->due_date ? (int) $today->diffInDays($project->due_date, false) : null;
                $activeStage = $project->stages->firstWhere('status', 'active') ?? $project->stages->first();
                $phase = $activeStage
                    ? preg_replace('/^\d+\.\s*/', '', $activeStage->name)
                    : ($project->hasFieldSite() ? 'Konstruksi' : 'Konsep');
                if ($project->status === 'done') {
                    $phase = 'Selesai';
                } elseif ($project->status === 'final_review') {
                    $phase = 'Review Akhir Klien';
                } elseif ($project->status === 'retention') {
                    $phase = 'Masa Retensi';
                } elseif ($project->status === 'review' && ! $activeStage) {
                    $phase = $project->hasFieldSite() ? 'Inspeksi / BAST' : 'Asistensi';
                }

                return [
                    'id' => $project->id,
                    'name' => $project->name,
                    'client_name' => $project->client_name,
                    'location' => $project->cleanLocation(),
                    'category' => $project->package_name ?: ($project->category ?: 'Paket 1'),
                    'project_type' => $project->project_type ?? 'perencanaan',
                    'phase' => $phase,
                    'cover_image_url' => $project->cover_image_url ?: '/project-covers/rumah-tropis.png',
                    'status' => $project->status,
                    'progress_percent' => $project->progress_percent,
                    'due_date' => $project->due_date?->format('Y-m-d'),
                    'days_left' => $daysLeft,
                    'members' => $project->members->map(fn ($m) => [
                        'id' => $m->id,
                        'name' => $m->name,
                        'photo_url' => $m->photo_url ?: $m->resolvedPortraitUrl(),
                        'role_in_project' => $m->pivot?->role_in_project ?? 'Anggota',
                    ])->values(),
                ];
            });

        $calendarEvents = CalendarController::getUnifiedEvents(
            $today->copy()->subMonth()->startOfMonth(),
            $today->copy()->addMonths(2)->endOfMonth()
        );

        $activities = ActivityLog::query()
            ->with('user:id,name,role,photo_url,portrait_url')
            ->when(! $user->isSuperAdmin(), fn ($q) => $q->whereNotIn('action', [
                'payroll.generated',
                'payroll.item_updated',
                'payroll.finalized',
                'payroll.paid',
                'employee.created',
                'employee.updated',
                'employee.status_toggled',
                'employee.deleted',
                'settings.updated',
            ]))
            ->when(! $user->canManagePlanningDocuments(), fn ($q) => $q->where('action', 'not like', 'planning_document.%'))
            ->when(! $user->isAdmin(), fn ($q) => $q->where(function ($sub) use ($user): void {
                $sub->where('user_id', $user->id)
                    ->orWhere('action', 'like', 'calendar.%');
            }))
            ->latest()
            ->take(6)
            ->get()
            ->map(fn (ActivityLog $log) => [
                'id' => $log->id,
                'user_id' => $log->user_id,
                'action' => $log->action,
                'description' => $log->description,
                'time' => $log->created_at->format('H:i'),
                'created_at' => $log->created_at->toIso8601String(),
                'created_at_human' => $log->created_at->diffForHumans(),
                'user' => $log->user ? [
                    'id' => $log->user->id,
                    'name' => $log->user->name,
                    'photo_url' => $log->user->photo_url ?: $log->user->resolvedPortraitUrl(),
                ] : null,
            ]);

        $officeSetting = OfficeSetting::current();

        $projectOptions = Project::query()
            ->whereIn('status', ['planning', 'ongoing', 'review'])
            ->select(['id', 'name'])
            ->orderBy('name')
            ->get();

        $todayDailyTasks = DailyTask::query()
            ->with(['project:id,name,client_name', 'projectTask:id,project_id,title,status', 'assignedBy:id,name'])
            ->where('user_id', $user->id)
            ->forDate($today)
            ->orderByRaw("CASE status WHEN 'in_progress' THEN 0 WHEN 'review' THEN 1 WHEN 'carried_over' THEN 2 WHEN 'done' THEN 3 ELSE 4 END")
            ->orderBy('id')
            ->get()
            ->map(fn (DailyTask $task): array => DailyTaskController::formatDailyTask($task))
            ->values();

        $dailyTaskProjects = DailyTaskController::getAccessibleProjectsWithKanbanTasks($user);

        $canSeeFieldSchedulesOnDashboard = $user->isAdmin() || $user->employee?->work_type === 'lapangan';
        $upcomingFieldSchedules = $canSeeFieldSchedulesOnDashboard
            ? $calendarEvents
                ->where('type', 'field_schedule')
                ->where('is_completed', false)
                ->filter(fn (array $e): bool => $e['date'] >= $today->format('Y-m-d') && $e['date'] <= $today->copy()->addDays(7)->format('Y-m-d'))
                ->take(5)
                ->values()
            : collect();

        $yearTasks = DailyTask::query()
            ->when(! $user->isAdmin(), fn ($q) => $q->where('user_id', $user->id))
            ->whereYear('work_date', $today->year)
            ->get(['work_date', 'status']);

        $yearAttendances = Attendance::query()
            ->when(! $user->isAdmin(), fn ($q) => $q->where('user_id', $user->id))
            ->whereYear('date', $today->year)
            ->whereIn('status', ['hadir', 'kurang_jam', 'site_visit'])
            ->get(['date']);

        $monthlyProductivity = collect(range(1, 12))->map(function (int $monthNum) use ($yearTasks, $yearAttendances): array {
            $tasksInMonth = $yearTasks->filter(fn (DailyTask $t): bool => $t->work_date->month === $monthNum);
            $doneTasks = $tasksInMonth->where('status', 'done')->count();
            $totalTasks = $tasksInMonth->count();
            $attendanceDays = $yearAttendances->filter(fn (Attendance $a): bool => $a->date->month === $monthNum)->count();

            return [
                'month' => $monthNum - 1,
                'tasks_done' => $doneTasks,
                'tasks_total' => $totalTasks,
                'attendance_days' => $attendanceDays,
                'score' => $totalTasks > 0 ? $totalTasks : $attendanceDays,
            ];
        })->values();

        $projectProgressChart = $allActiveProjects
            ->take(10)
            ->map(function (Project $project) use ($today): array {
                $daysLeft = $project->due_date ? (int) $today->diffInDays($project->due_date, false) : null;
                $activeStage = $project->stages->firstWhere('status', 'active') ?? $project->stages->first();
                $phase = $activeStage
                    ? preg_replace('/^\d+\.\s*/', '', $activeStage->name)
                    : ($project->hasFieldSite() ? 'Konstruksi' : 'Konsep');
                $pic = $project->members->first()?->name ?? $project->owner?->name ?? 'Tim RIM';

                $clientWords = preg_split('/\s+/', trim((string) $project->client_name)) ?: [];
                $shortLabel = count($clientWords) > 0
                    ? implode(' ', array_slice($clientWords, 0, 2))
                    : mb_strimwidth($project->name, 0, 12, '…');

                return [
                    'id' => $project->id,
                    'name' => $project->name,
                    'short_label' => mb_strimwidth($shortLabel, 0, 12, '…'),
                    'client_name' => $project->client_name,
                    'phase' => $phase,
                    'pic_name' => $pic,
                    'progress_percent' => (int) ($project->progress_percent ?? 0),
                    'days_left' => $daysLeft,
                    'is_field' => $project->hasFieldSite(),
                ];
            })
            ->values();

        $workloadMap = [];
        foreach ($allActiveProjects as $project) {
            $assignedUsers = $project->members->isNotEmpty()
                ? $project->members
                : ($project->owner ? collect([$project->owner]) : collect());

            foreach ($assignedUsers as $member) {
                if (! isset($workloadMap[$member->id])) {
                    $firstName = explode(' ', trim($member->name))[0] ?: $member->name;
                    $workloadMap[$member->id] = [
                        'id' => $member->id,
                        'name' => $member->name,
                        'short_name' => mb_strimwidth($firstName, 0, 10, '…'),
                        'active_projects_count' => 0,
                        'progress_sum' => 0,
                    ];
                }
                $workloadMap[$member->id]['active_projects_count']++;
                $workloadMap[$member->id]['progress_sum'] += (int) ($project->progress_percent ?? 0);
            }
        }

        $teamWorkloadChart = collect($workloadMap)
            ->sortByDesc('active_projects_count')
            ->take(10)
            ->map(fn (array $item): array => [
                'id' => $item['id'],
                'name' => $item['name'],
                'short_name' => $item['short_name'],
                'active_projects_count' => $item['active_projects_count'],
                'avg_progress' => $item['active_projects_count'] > 0
                    ? (int) round($item['progress_sum'] / $item['active_projects_count'])
                    : 0,
            ])
            ->values();

        $currentMonthAttendances = Attendance::query()
            ->where('user_id', $user->id)
            ->whereMonth('date', $today->month)
            ->whereYear('date', $today->year)
            ->get();

        $monthlyLatePermitCount = LeaveRequest::query()
            ->where('user_id', $user->id)
            ->where('type', 'izin_terlambat')
            ->where('status', 'approved')
            ->whereMonth('start_date', $today->month)
            ->whereYear('start_date', $today->year)
            ->count();

        $indonesianMonths = [
            1 => 'Januari',
            2 => 'Februari',
            3 => 'Maret',
            4 => 'April',
            5 => 'Mei',
            6 => 'Juni',
            7 => 'Juli',
            8 => 'Agustus',
            9 => 'September',
            10 => 'Oktober',
            11 => 'November',
            12 => 'Desember',
        ];

        $monthlyHourBalance = [
            ...Attendance::computeMonthlyHourBalance($currentMonthAttendances),
            'late_permit_count' => $monthlyLatePermitCount,
            'month_label' => ($indonesianMonths[$today->month] ?? $today->format('F')).' '.$today->year,
        ];

        $leaveTypeLabels = [
            'izin_terlambat' => 'Izin Terlambat',
            'wfh' => 'WFH',
            'cuti' => 'Cuti Tahunan',
            'sakit' => 'Sakit',
            'izin' => 'Izin',
        ];

        $recentLeaves = LeaveRequest::query()
            ->where('user_id', $user->id)
            ->latest('created_at')
            ->take(4)
            ->get()
            ->map(function (LeaveRequest $lr) use ($leaveTypeLabels): array {
                $dateSummary = $lr->start_date->isSameDay($lr->end_date)
                    ? $lr->start_date->translatedFormat('d M')
                    : $lr->start_date->translatedFormat('d M').'–'.$lr->end_date->translatedFormat('d M');

                if ($lr->type === 'izin_terlambat' && $lr->estimated_arrival_time) {
                    $dateSummary .= ' · Est. '.$lr->estimated_arrival_time;
                } elseif ($lr->total_days > 1) {
                    $dateSummary .= " ({$lr->total_days} hr)";
                }

                $note = null;
                if ($lr->type === 'izin_terlambat' && $lr->status === 'approved') {
                    $note = $lr->late_compensation_mode === 'excused'
                        ? 'Pulang normal'
                        : 'Akumulasi bulanan';
                }

                return [
                    'id' => "leave-{$lr->id}",
                    'category' => 'leave',
                    'type_label' => $leaveTypeLabels[$lr->type] ?? ucfirst($lr->type),
                    'summary' => $dateSummary,
                    'status' => $lr->status,
                    'note' => $note,
                    'sort_ts' => $lr->created_at?->getTimestamp() ?? 0,
                ];
            });

        $recentOvertimes = Overtime::query()
            ->with('project:id,name')
            ->where('user_id', $user->id)
            ->latest('created_at')
            ->take(4)
            ->get()
            ->map(function (Overtime $ot): array {
                $datePart = $ot->start_at?->translatedFormat('d M') ?? '-';
                $durPart = $ot->duration_minutes
                    ? $ot->duration_minutes.' mnt'
                    : ($ot->status === 'active' ? 'Sedang berjalan' : 'Menunggu');

                return [
                    'id' => "overtime-{$ot->id}",
                    'category' => 'overtime',
                    'type_label' => 'Lembur',
                    'summary' => "{$datePart} · {$durPart}",
                    'status' => $ot->status,
                    'note' => $ot->project?->name,
                    'sort_ts' => $ot->created_at?->getTimestamp() ?? 0,
                ];
            });

        $recentAdjustments = Attendance::query()
            ->where('user_id', $user->id)
            ->whereIn('adjustment_status', ['pending', 'approved', 'rejected'])
            ->latest('updated_at')
            ->take(4)
            ->get()
            ->map(function (Attendance $att): array {
                $datePart = $att->date?->translatedFormat('d M') ?? '-';
                $timePart = $att->adjusted_check_in_at?->format('H:i')
                    ?? $att->adjusted_check_out_at?->format('H:i');

                return [
                    'id' => "adjustment-{$att->id}",
                    'category' => 'adjustment',
                    'type_label' => 'Koreksi Jam',
                    'summary' => $timePart ? "{$datePart} · {$timePart} WIB" : $datePart,
                    'status' => (string) $att->adjustment_status,
                    'note' => null,
                    'sort_ts' => $att->updated_at?->getTimestamp() ?? 0,
                ];
            });

        $recentPersonalRequests = collect()
            ->merge($recentLeaves)
            ->merge($recentOvertimes)
            ->merge($recentAdjustments)
            ->sortByDesc('sort_ts')
            ->take(4)
            ->map(fn (array $item): array => [
                'id' => $item['id'],
                'category' => $item['category'],
                'type_label' => $item['type_label'],
                'summary' => $item['summary'],
                'status' => $item['status'],
                'note' => $item['note'],
            ])
            ->values();

        $teamDailyFocusSummary = null;
        if ($user->isSuperAdmin()) {
            $activeStaff = User::query()
                ->with('employee:id,user_id,position,department')
                ->where('is_active', true)
                ->where('role', '!=', UserRole::SuperAdmin)
                ->orderBy('name')
                ->get(['id', 'name', 'photo_url', 'portrait_url', 'role']);

            $staffIds = $activeStaff->pluck('id')->all();

            $teamTasksByUser = DailyTask::query()
                ->with('project:id,name')
                ->whereIn('user_id', $staffIds)
                ->forDate($today)
                ->orderByRaw("CASE status WHEN 'review' THEN 0 WHEN 'in_progress' THEN 1 WHEN 'carried_over' THEN 2 WHEN 'done' THEN 3 ELSE 4 END")
                ->orderBy('id')
                ->get()
                ->groupBy('user_id');

            $totalTeamTasks = 0;
            $doneTeamTasks = 0;
            $reviewTeamTasks = 0;
            $staffWithPlan = 0;

            $teamMembers = $activeStaff
                ->map(function (User $staff) use (
                    $teamTasksByUser,
                    &$totalTeamTasks,
                    &$doneTeamTasks,
                    &$reviewTeamTasks,
                    &$staffWithPlan,
                ): array {
                    $tasks = $teamTasksByUser->get($staff->id, collect());
                    $taskCount = $tasks->count();
                    $doneCount = $tasks->where('status', 'done')->count();
                    $reviewCount = $tasks->where('status', 'review')->count();

                    if ($taskCount > 0) {
                        $staffWithPlan++;
                    }
                    $totalTeamTasks += $taskCount;
                    $doneTeamTasks += $doneCount;
                    $reviewTeamTasks += $reviewCount;

                    return [
                        'id' => $staff->id,
                        'name' => $staff->name,
                        'photo_url' => $staff->photo_url ?: $staff->resolvedPortraitUrl(),
                        'position' => $staff->employee?->position ?: 'Staf Studio',
                        'department' => $staff->employee?->department ?: 'Studio',
                        'total_count' => $taskCount,
                        'done_count' => $doneCount,
                        'review_count' => $reviewCount,
                        'tasks' => $tasks->map(fn (DailyTask $t): array => [
                            'id' => $t->id,
                            'title' => $t->title,
                            'status' => $t->status,
                            'review_target' => $t->review_target,
                            'project_name' => $t->project?->name,
                        ])->values()->all(),
                    ];
                })
                ->sortBy([
                    fn (array $a, array $b): int => ($b['total_count'] > 0 ? 1 : 0) <=> ($a['total_count'] > 0 ? 1 : 0),
                    fn (array $a, array $b): int => $b['review_count'] <=> $a['review_count'],
                    fn (array $a, array $b): int => strcmp($a['name'], $b['name']),
                ])
                ->values()
                ->all();

            $teamDailyFocusSummary = [
                'total_staff_count' => $activeStaff->count(),
                'staff_with_plan_count' => $staffWithPlan,
                'missing_plan_count' => max(0, $activeStaff->count() - $staffWithPlan),
                'total_tasks_count' => $totalTeamTasks,
                'done_count' => $doneTeamTasks,
                'review_count' => $reviewTeamTasks,
                'members' => $teamMembers,
            ];
        }

        // Bento dashboard extras: tenure label, weekly daily hours/presence series, project distribution & team showcase
        $joinDate = $user->employee?->join_date;
        $tenureLabel = 'Tim RIM Studio';
        if ($joinDate) {
            $years = (int) $joinDate->diffInYears($today);
            if ($years >= 1) {
                $tenureLabel = "{$years}+ thn di RIM";
            } else {
                $months = max(1, (int) $joinDate->diffInMonths($today));
                $tenureLabel = "{$months} bln di RIM";
            }
        }

        $weekStart = $today->copy()->startOfWeek();
        $weekEnd = $weekStart->copy()->addDays(5);
        $dayShortLabels = ['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb'];

        $weekAttendances = Attendance::query()
            ->whereBetween('date', [$weekStart->toDateString(), $weekEnd->toDateString()])
            ->when(! $user->isSuperAdmin(), fn ($q) => $q->where('user_id', $user->id))
            ->when($user->isSuperAdmin(), fn ($q) => $q->whereHas('user', fn ($uq) => $uq->where('is_active', true)->where('role', '!=', UserRole::SuperAdmin)))
            ->get(['user_id', 'date', 'actual_work_minutes', 'check_in_at', 'check_out_at', 'status']);

        $weeklyDailySeries = [];
        for ($offset = 0; $offset < 6; $offset++) {
            $day = $weekStart->copy()->addDays($offset);
            $dayStr = $day->toDateString();
            $dayRows = $weekAttendances->filter(fn (Attendance $a): bool => $a->date?->toDateString() === $dayStr);

            $totalMinutesForDay = 0;
            foreach ($dayRows as $row) {
                if ($row->actual_work_minutes !== null) {
                    $totalMinutesForDay += max(0, (int) $row->actual_work_minutes);
                } elseif ($row->check_in_at && ! $row->check_out_at && $day->isSameDay($today)) {
                    $totalMinutesForDay += max(0, (int) $row->check_in_at->diffInMinutes(now()));
                }
            }

            $attendingCount = $dayRows->pluck('user_id')->unique()->count();
            $hoursValue = $user->isSuperAdmin()
                ? ($attendingCount > 0 ? round(($totalMinutesForDay / $attendingCount) / 60, 1) : 0.0)
                : round($totalMinutesForDay / 60, 1);

            $weeklyDailySeries[] = [
                'day_label' => $dayShortLabels[$offset] ?? $day->format('D'),
                'date' => $dayStr,
                'is_today' => $day->isSameDay($today),
                'hours' => $hoursValue,
                'present_count' => $attendingCount,
            ];
        }

        $teamAvgWeeklyHours = 0.0;
        if ($user->isSuperAdmin()) {
            $byStaffMinutes = [];
            foreach ($weekAttendances as $row) {
                $mins = $row->actual_work_minutes !== null
                    ? max(0, (int) $row->actual_work_minutes)
                    : ($row->check_in_at && ! $row->check_out_at && $row->date?->isSameDay($today)
                        ? max(0, (int) $row->check_in_at->diffInMinutes(now()))
                        : 0);
                $byStaffMinutes[$row->user_id] = ($byStaffMinutes[$row->user_id] ?? 0) + $mins;
            }
            if (count($byStaffMinutes) > 0) {
                $teamAvgWeeklyHours = round((array_sum($byStaffMinutes) / count($byStaffMinutes)) / 60, 1);
            }
        }

        $planningActiveCount = Project::query()
            ->whereIn('status', $activeStatuses)
            ->where(function ($q): void {
                $q->where('project_type', 'perencanaan')->orWhereNull('project_type');
            })
            ->count();

        $fieldActiveCount = Project::query()
            ->whereIn('status', $activeStatuses)
            ->whereIn('project_type', Project::FIELD_TYPES)
            ->count();

        $todayPresentUserIds = Attendance::query()
            ->whereDate('date', $today)
            ->whereIn('status', ['hadir', 'kurang_jam', 'site_visit'])
            ->pluck('user_id')
            ->unique()
            ->all();

        $teamShowcase = User::query()
            ->with('employee:id,user_id,position,department')
            ->where('is_active', true)
            ->where('role', '!=', UserRole::SuperAdmin)
            ->orderBy('name')
            ->get(['id', 'name', 'role', 'photo_url', 'portrait_url'])
            ->map(function (User $member) use ($todayPresentUserIds): array {
                $portraitUrl = $member->resolvedPortraitUrl();
                $firstName = explode(' ', trim($member->name))[0] ?: $member->name;

                return [
                    'id' => $member->id,
                    'name' => $member->name,
                    'first_name' => $firstName,
                    'position' => $member->employee?->position ?: 'Tim Studio',
                    'department' => $member->employee?->department ?: 'Perencanaan',
                    'portrait_url' => $portraitUrl,
                    'has_cutout' => $member->hasStudioCutoutPortrait(),
                    'is_present_today' => in_array($member->id, $todayPresentUserIds, true),
                ];
            })
            ->sortByDesc(fn (array $m): int => ($m['has_cutout'] ? 2 : 0) + ($m['is_present_today'] ? 1 : 0))
            ->take(6)
            ->values()
            ->all();

        $recentWorkdays = [];
        $cursor = $today->copy();
        while (count($recentWorkdays) < 14) {
            if (! $cursor->isSunday()) {
                array_unshift($recentWorkdays, $cursor->copy());
            }
            $cursor->subDay();
        }

        $recentStart = $recentWorkdays[0]->toDateString();
        $recentEnd = $recentWorkdays[count($recentWorkdays) - 1]->toDateString();

        $recentAttendances = Attendance::query()
            ->whereBetween('date', [$recentStart, $recentEnd])
            ->when(! $user->isSuperAdmin(), fn ($q) => $q->where('user_id', $user->id))
            ->when($user->isSuperAdmin(), fn ($q) => $q->whereHas('user', fn ($uq) => $uq->where('is_active', true)->where('role', '!=', UserRole::SuperAdmin)))
            ->get(['user_id', 'date', 'actual_work_minutes', 'check_in_at', 'check_out_at']);

        $recentDailySeries = [];
        foreach ($recentWorkdays as $day) {
            $dayStr = $day->toDateString();
            $dayRows = $recentAttendances->filter(fn (Attendance $a): bool => $a->date?->toDateString() === $dayStr);

            $totalMins = 0;
            foreach ($dayRows as $row) {
                if ($row->actual_work_minutes !== null) {
                    $totalMins += max(0, (int) $row->actual_work_minutes);
                } elseif ($row->check_in_at && ! $row->check_out_at && $day->isSameDay($today)) {
                    $totalMins += max(0, (int) $row->check_in_at->diffInMinutes(now()));
                }
            }

            $attCount = $dayRows->pluck('user_id')->unique()->count();
            $hoursVal = $user->isSuperAdmin()
                ? ($attCount > 0 ? round(($totalMins / $attCount) / 60, 1) : 0.0)
                : round($totalMins / 60, 1);

            $dayNamesShort = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
            $monthNamesShort = [
                1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr', 5 => 'Mei', 6 => 'Jun',
                7 => 'Jul', 8 => 'Agu', 9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
            ];
            $fullLabel = ($dayNamesShort[$day->dayOfWeek] ?? '').', '.$day->day.' '.($monthNamesShort[$day->month] ?? '');

            $recentDailySeries[] = [
                'day_label' => $day->format('d/m'),
                'full_label' => $fullLabel,
                'date' => $dayStr,
                'is_today' => $day->isSameDay($today),
                'hours' => $hoursVal,
                'present_count' => $attCount,
            ];
        }

        $bentoData = [
            'tenure_label' => $tenureLabel,
            'office_present_count' => $officePresentCount,
            'wfh_count' => $wfhCount,
            'site_visit_count' => $siteVisitCount,
            'team_avg_weekly_hours' => $teamAvgWeeklyHours,
            'weekly_daily_series' => $weeklyDailySeries,
            'recent_daily_series' => $recentDailySeries,
            'project_distribution' => [
                'total' => $planningActiveCount + $fieldActiveCount + $surveyProjectsCount,
                'planning' => $planningActiveCount,
                'field' => $fieldActiveCount,
                'survey' => $surveyProjectsCount,
            ],
            'team_showcase' => $teamShowcase,
        ];

        return Inertia::render('Dashboard', [
            'metrics' => $metrics,
            'bentoData' => $bentoData,
            'todayAttendance' => $todayAttendance,
            'monthlyHourBalance' => $monthlyHourBalance,
            'recentPersonalRequests' => $recentPersonalRequests,
            'teamDailyFocusSummary' => $teamDailyFocusSummary,
            'projects' => $projects,
            'projectProgressChart' => $projectProgressChart,
            'teamWorkloadChart' => $teamWorkloadChart,
            'calendarEvents' => $calendarEvents,
            'upcomingFieldSchedules' => $upcomingFieldSchedules,
            'activities' => $activities,
            'monthlyProductivity' => $monthlyProductivity,
            'currentYear' => $today->year,
            'officeSetting' => $officeSetting,
            'projectOptions' => $projectOptions,
            'todayDailyTasks' => $todayDailyTasks,
            'dailyTaskProjects' => $dailyTaskProjects,
        ]);
    }
}
