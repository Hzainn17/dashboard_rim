<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Attendance;
use App\Models\CalendarEvent;
use App\Models\Project;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class ConstructionController extends Controller
{
    /**
     * Display the RIM Konstruksi workspace dashboard (Nuvio-inspired UI + Holsite construction logic).
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user && ($user->isAdmin() || $user->isFieldWorker()), 403);

        $today = Carbon::today();
        $canViewFinancials = $user->isAdmin();

        $projectsQuery = Project::query()
            ->with(['owner:id,name,photo_url', 'members:id,name,photo_url'])
            ->whereIn('project_type', Project::FIELD_TYPES)
            ->orderByRaw("CASE WHEN status = 'ongoing' THEN 0 WHEN status = 'review' THEN 1 WHEN status = 'planning' THEN 2 WHEN status = 'on_hold' THEN 3 ELSE 4 END")
            ->orderByDesc('updated_at');

        if (! $user->isAdmin()) {
            $projectsQuery->where(function ($q) use ($user): void {
                $q->where('owner_id', $user->id)
                    ->orWhereHas('members', fn ($m) => $m->where('users.id', $user->id));
            });
        }

        $fieldProjects = $projectsQuery->get();

        $upcomingCount = $fieldProjects->where('status', 'planning')->count();
        $inProgressCount = $fieldProjects->whereIn('status', ['ongoing', 'review'])->count();
        $completedCount = $fieldProjects->where('status', 'done')->count();
        $activeProjects = $fieldProjects->whereNotIn('status', ['done']);
        $avgProgressRate = $activeProjects->isNotEmpty()
            ? (int) round($activeProjects->avg('progress_percent') ?? 0)
            : ($fieldProjects->isNotEmpty() ? (int) round($fieldProjects->avg('progress_percent') ?? 0) : 0);

        $totalContractValue = $canViewFinancials
            ? (float) $fieldProjects->sum(fn (Project $p): float => (float) ($p->estimated_budget ?? 0))
            : 0.0;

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

        return Inertia::render('Construction/Index', [
            'canViewFinancials' => $canViewFinancials,
            'todayIso' => $today->format('Y-m-d'),
            'stats' => [
                'upcoming_count' => $upcomingCount,
                'in_progress_count' => $inProgressCount,
                'completed_count' => $completedCount,
                'avg_progress_rate' => $avgProgressRate,
                'total_projects' => $fieldProjects->count(),
                'total_contract_value' => $totalContractValue,
                'today_site_visits' => $todaySiteVisits,
            ],
            'projects' => $fieldProjects->map(fn (Project $p): array => [
                'id' => $p->id,
                'name' => $p->name,
                'client_name' => $p->client_name,
                'location' => $p->location,
                'project_type' => $p->project_type ?? 'pembangunan',
                'status' => $p->status,
                'progress_percent' => (int) ($p->progress_percent ?? 0),
                'estimated_budget' => $canViewFinancials ? (float) ($p->estimated_budget ?? 0) : null,
                'start_date' => $p->start_date?->format('Y-m-d'),
                'due_date' => $p->due_date?->format('Y-m-d'),
                'owner_name' => $p->owner?->name ?? 'Tim Lapangan',
            ])->values(),
            'upcomingEvents' => $upcomingEvents,
            'recentActivities' => $recentActivities,
        ]);
    }
}
