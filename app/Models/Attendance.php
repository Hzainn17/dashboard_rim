<?php

namespace App\Models;

use Database\Factories\AttendanceFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

#[Fillable([
    'user_id', 'date', 'mode', 'is_weekend', 'compensation_type', 'exchange_date',
    'compensation_status', 'check_in_at', 'check_out_at',
    'check_in_lat', 'check_in_lng', 'check_out_lat', 'check_out_lng',
    'check_in_distance_meters', 'target_work_minutes', 'actual_work_minutes',
    'shortage_minutes', 'status', 'is_auto_closed', 'adjustment_type',
    'adjustment_status', 'adjusted_check_in_at', 'adjusted_check_out_at',
    'adjustment_reason', 'site_visit_project_id', 'site_visit_photo_url',
    'site_visit_status', 'approved_by', 'approved_at', 'notes',
])]
class Attendance extends Model
{
    /** @use HasFactory<AttendanceFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'date' => 'date',
            'exchange_date' => 'date',
            'is_weekend' => 'boolean',
            'is_auto_closed' => 'boolean',
            'check_in_at' => 'datetime',
            'check_out_at' => 'datetime',
            'adjusted_check_in_at' => 'datetime',
            'adjusted_check_out_at' => 'datetime',
            'approved_at' => 'datetime',
            'check_in_lat' => 'decimal:7',
            'check_in_lng' => 'decimal:7',
            'check_out_lat' => 'decimal:7',
            'check_out_lng' => 'decimal:7',
            'check_in_distance_meters' => 'integer',
            'target_work_minutes' => 'integer',
            'actual_work_minutes' => 'integer',
            'shortage_minutes' => 'integer',
        ];
    }

    /**
     * Effective start of counted work hours.
     *
     * Employees may check in before 08:00 WIB so they don't forget to clock in,
     * while target work hours (9h office -> 17:00, 8h field -> 16:00, 6h Saturday field -> 14:00)
     * always begin counting at 08:00 WIB. When an approved "excused" late permit exists
     * for that day, work hours are also counted starting from 08:00 WIB.
     */
    public static function effectiveWorkStart(Carbon $checkInAt, bool $isExcusedLatePermit = false): Carbon
    {
        $officialStart = $checkInAt->copy()->setTime(8, 0, 0);

        if ($isExcusedLatePermit || $checkInAt->lt($officialStart)) {
            return $officialStart;
        }

        return $checkInAt->copy();
    }

    /**
     * Determine whether the user has an approved "excused" late arrival permit on a given date.
     */
    public static function hasExcusedLatePermit(int $userId, Carbon $date): bool
    {
        return LeaveRequest::query()
            ->where('user_id', $userId)
            ->where('type', 'izin_terlambat')
            ->where('status', 'approved')
            ->where('late_compensation_mode', 'excused')
            ->whereDate('start_date', '<=', $date)
            ->whereDate('end_date', '>=', $date)
            ->exists();
    }

    /**
     * Return this attendance record's effective counted work start timestamp.
     */
    public function effectiveCheckInAt(?bool $isExcusedLatePermit = null): ?Carbon
    {
        if (! $this->check_in_at) {
            return null;
        }

        $excused = $isExcusedLatePermit ?? self::hasExcusedLatePermit(
            $this->user_id,
            $this->date ?? $this->check_in_at,
        );

        return self::effectiveWorkStart($this->check_in_at, $excused);
    }

    /**
     * Compute monthly accumulated work-hour balance (resets automatically every month).
     * Extra regular work minutes beyond daily target offset monthly shortage minutes
     * without interfering with separately tracked paid overtime sessions.
     *
     * @param  iterable<int, self>  $attendances
     * @return array{
     *     raw_shortage_minutes: int,
     *     surplus_minutes: int,
     *     offset_minutes: int,
     *     net_shortage_minutes: int,
     *     net_surplus_minutes: int
     * }
     */
    public static function computeMonthlyHourBalance(iterable $attendances): array
    {
        $rawShortage = 0;
        $surplus = 0;

        foreach ($attendances as $att) {
            if ($att->is_weekend) {
                continue;
            }
            if (! in_array($att->status, ['hadir', 'kurang_jam', 'site_visit'], true)) {
                continue;
            }

            $rawShortage += max(0, (int) ($att->shortage_minutes ?? 0));

            if ($att->check_out_at && $att->actual_work_minutes !== null && $att->target_work_minutes > 0) {
                $extra = (int) $att->actual_work_minutes - (int) $att->target_work_minutes;
                if ($extra > 0) {
                    $surplus += $extra;
                }
            }
        }

        $offset = min($rawShortage, $surplus);

        return [
            'raw_shortage_minutes' => $rawShortage,
            'surplus_minutes' => $surplus,
            'offset_minutes' => $offset,
            'net_shortage_minutes' => max(0, $rawShortage - $surplus),
            'net_surplus_minutes' => max(0, $surplus - $rawShortage),
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function siteVisitProject(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'site_visit_project_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    /**
     * @return HasMany<Overtime, $this>
     */
    public function overtimes(): HasMany
    {
        return $this->hasMany(Overtime::class);
    }
}
