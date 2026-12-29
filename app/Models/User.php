<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Enums\UserRole;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

#[Fillable(['name', 'email', 'password', 'role', 'phone', 'is_active', 'photo_url', 'portrait_url', 'notifications_read_at', 'construction_notifications_read_at'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'notifications_read_at' => 'datetime',
            'construction_notifications_read_at' => 'datetime',
            'password' => 'hashed',
            'role' => UserRole::class,
            'is_active' => 'boolean',
        ];
    }

    /**
     * Determine whether the user is a Super Admin (full studio, HR, and payroll access).
     */
    public function isSuperAdmin(): bool
    {
        return $this->role === UserRole::SuperAdmin;
    }

    /**
     * Determine whether the user is a studio admin (Super Admin or regular Admin).
     */
    public function isAdmin(): bool
    {
        return in_array($this->role, [UserRole::SuperAdmin, UserRole::Admin], true);
    }

    /**
     * Determine whether the user can manage Planning Commercial Documents (Penawaran, Invoice, Kwitansi):
     * Super Admin, Admin, or Admin Project / Administrasi Perencanaan (e.g. Rindi).
     */
    public function canManagePlanningDocuments(): bool
    {
        if ($this->isAdmin()) {
            return true;
        }

        $position = strtolower((string) ($this->employee?->position ?? ''));

        return str_contains($position, 'admin');
    }

    /**
     * Determine whether the user acts as a PM / Division Lead (Super Admin, Admin, or Lead Arsitek / PM position).
     */
    public function isDivisionLead(): bool
    {
        if ($this->isAdmin()) {
            return true;
        }

        $position = strtolower((string) ($this->employee?->position ?? ''));

        return str_contains($position, 'lead')
            || str_contains($position, 'project manager')
            || str_contains($position, 'manager')
            || str_contains($position, 'kepala')
            || preg_match('/\bpm\b/i', $position) === 1;
    }

    /**
     * Determine whether the user is a field employee (karyawan lapangan).
     */
    public function isFieldWorker(): bool
    {
        return ($this->employee?->work_type ?? 'kantor') === 'lapangan';
    }

    /**
     * Determine whether the user is a project-based freelancer (exempt from daily attendance & monthly payroll).
     */
    public function isFreelancer(): bool
    {
        return ($this->employee?->employment_status ?? 'tetap') === 'freelance';
    }

    /**
     * Daily target working hours:
     * - Field workers: 8 hours (08:00-16:00) Monday-Friday, 6 hours (08:00-14:00) on Saturday.
     * - Office workers: studio standard (default 9 hours, 08:00-17:00) Monday-Friday.
     */
    public function dailyTargetWorkHours(?Carbon $date = null): int
    {
        if ($this->isFieldWorker()) {
            $targetDate = $date ?? Carbon::today();
            if ($targetDate->isSaturday()) {
                return 6;
            }

            return 8;
        }

        return OfficeSetting::current()->standard_work_hours ?: 9;
    }

    /**
     * Daily target working minutes.
     */
    public function dailyTargetWorkMinutes(?Carbon $date = null): int
    {
        return $this->dailyTargetWorkHours($date) * 60;
    }

    /**
     * Determine whether the given date is a weekly off day for this employee.
     * Field workers work Monday-Saturday (off on Sunday only).
     * Office workers work Monday-Friday (off on Saturday & Sunday).
     */
    public function isOffDay(Carbon $date): bool
    {
        if ($this->isFieldWorker()) {
            return $date->isSunday();
        }

        return $date->isWeekend();
    }

    /**
     * Scope a query to only include active users.
     *
     * @param  Builder<User>  $query
     */
    public function scopeActive(Builder $query): void
    {
        $query->where('is_active', true);
    }

    /**
     * @return HasOne<Employee, $this>
     */
    public function employee(): HasOne
    {
        return $this->hasOne(Employee::class);
    }

    /**
     * @return HasMany<Project, $this>
     */
    public function ownedProjects(): HasMany
    {
        return $this->hasMany(Project::class, 'owner_id');
    }

    /**
     * Resolve the studio cutout/portrait URL for dashboard cards.
     * Falls back to matching bundled team cutout assets in public/images/team/ or photo_url.
     */
    public function resolvedPortraitUrl(): ?string
    {
        if (is_string($this->portrait_url) && $this->portrait_url !== '') {
            return $this->portrait_url;
        }

        $nameTokens = collect(preg_split('/\s+/u', trim((string) $this->name)) ?: [])
            ->map(fn (string $raw): string => Str::slug($raw))
            ->filter(fn (string $t): bool => strlen($t) >= 3)
            ->values();

        // 1. Exact token match (e.g. "Hilma Zain" -> hilma-cutout.png, "Muhammad Alief" -> alief-cutout.png)
        foreach ($nameTokens as $token) {
            $candidate = "/images/team/{$token}-cutout.png";
            if (File::exists(public_path(ltrim($candidate, '/')))) {
                return $candidate;
            }
        }

        // 2. Prefix / suffix nickname match against bundled personal cutouts (e.g. "Nuraliyah" -> nur-cutout.png, "Avyra" -> vyra-cutout.png)
        $teamDir = public_path('images/team');
        if ($nameTokens->isNotEmpty() && File::isDirectory($teamDir)) {
            foreach (File::files($teamDir) as $file) {
                $filename = $file->getFilename();
                if (! str_ends_with($filename, '-cutout.png')) {
                    continue;
                }
                $slug = Str::before($filename, '-cutout.png');
                if (
                    strlen($slug) < 3
                    || str_starts_with($slug, 'founder')
                    || str_starts_with($slug, 'cofounder')
                    || str_starts_with($slug, 'tim-')
                ) {
                    continue;
                }

                foreach ($nameTokens as $token) {
                    if (str_starts_with($token, $slug) || str_ends_with($token, $slug)) {
                        return "/images/team/{$filename}";
                    }
                }
            }
        }

        $position = strtolower((string) ($this->employee?->position ?? ''));
        if (
            (str_contains($position, 'co-founder') || str_contains($position, 'cofounder') || str_contains($position, 'co founder'))
            && File::exists(public_path('images/team/cofounder-real-cutout.png'))
        ) {
            return '/images/team/cofounder-real-cutout.png';
        }

        if (
            ($this->isSuperAdmin() || str_contains($position, 'founder'))
            && File::exists(public_path('images/team/founder-real-cutout.png'))
        ) {
            return '/images/team/founder-real-cutout.png';
        }

        return $this->photo_url ?: null;
    }

    /**
     * Determine whether the resolved portrait URL is a studio cutout PNG meant for transparent framing.
     */
    public function hasStudioCutoutPortrait(): bool
    {
        $url = $this->resolvedPortraitUrl();
        if (! $url) {
            return false;
        }

        $lower = strtolower($url);

        return str_starts_with($lower, '/images/team/')
            || str_starts_with($lower, '/uploads/portraits/')
            || str_ends_with($lower, '-cutout.png');
    }

    /**
     * List bundled studio cutout portraits from public/images/team/ for Super Admin assignment.
     *
     * @return array<int, array{url: string, filename: string, label: string}>
     */
    public static function availableTeamPortraits(): array
    {
        $dir = public_path('images/team');
        if (! File::isDirectory($dir)) {
            return [];
        }

        $items = [];
        foreach (File::files($dir) as $file) {
            $ext = strtolower($file->getExtension());
            if (! in_array($ext, ['png', 'webp', 'jpg', 'jpeg'], true)) {
                continue;
            }

            $filename = $file->getFilename();
            $rawName = pathinfo($filename, PATHINFO_FILENAME);
            $cleanLabel = Str::of($rawName)
                ->replace(['-real-cutout', '-cutout', '_', '-'], [' ', ' ', ' ', ' '])
                ->squish()
                ->title()
                ->toString();

            $items[] = [
                'url' => "/images/team/{$filename}",
                'filename' => $filename,
                'label' => $cleanLabel !== '' ? $cleanLabel : $filename,
            ];
        }

        usort($items, fn (array $a, array $b): int => strcmp($a['label'], $b['label']));

        return $items;
    }

    /**
     * @return BelongsToMany<Project, $this>
     */
    public function projects(): BelongsToMany
    {
        return $this->belongsToMany(Project::class, 'project_members')
            ->withPivot('role_in_project')
            ->withTimestamps();
    }

    /**
     * @return HasMany<ProjectTask, $this>
     */
    public function assignedTasks(): HasMany
    {
        return $this->hasMany(ProjectTask::class, 'assignee_id');
    }

    /**
     * @return HasMany<Attendance, $this>
     */
    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    /**
     * @return HasMany<Overtime, $this>
     */
    public function overtimes(): HasMany
    {
        return $this->hasMany(Overtime::class);
    }

    /**
     * @return HasMany<LeaveRequest, $this>
     */
    public function leaveRequests(): HasMany
    {
        return $this->hasMany(LeaveRequest::class);
    }

    /**
     * @return BelongsToMany<CalendarEvent, $this>
     */
    public function calendarEvents(): BelongsToMany
    {
        return $this->belongsToMany(CalendarEvent::class, 'event_participants', 'user_id', 'event_id')
            ->withPivot('response_status')
            ->withTimestamps();
    }

    /**
     * @return HasMany<PayrollItem, $this>
     */
    public function payrollItems(): HasMany
    {
        return $this->hasMany(PayrollItem::class);
    }

    /**
     * @return HasMany<ActivityLog, $this>
     */
    public function activityLogs(): HasMany
    {
        return $this->hasMany(ActivityLog::class);
    }

    /**
     * @return HasMany<DailyTask, $this>
     */
    public function dailyTasks(): HasMany
    {
        return $this->hasMany(DailyTask::class);
    }
}
