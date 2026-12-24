<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'project_id', 'worker_id', 'attendance_date', 'status', 'clock_in', 'clock_out',
    'day_fraction', 'overtime_hours', 'work_minutes', 'daily_rate_snapshot', 'overtime_rate_snapshot',
    'base_wage', 'overtime_wage', 'deduction_amount', 'total_wage', 'notes', 'recorded_by',
])]
class ConstructionWorkerAttendance extends Model
{
    /**
     * Attendance status labels for field workers.
     *
     * @var array<string, string>
     */
    public const STATUSES = [
        'present' => 'Hadir Penuh',
        'half_day' => 'Setengah Hari',
        'sick' => 'Sakit',
        'permit' => 'Izin',
        'absent' => 'Alpa / Tidak Hadir',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'attendance_date' => 'date',
            'day_fraction' => 'float',
            'overtime_hours' => 'float',
            'work_minutes' => 'integer',
            'daily_rate_snapshot' => 'integer',
            'overtime_rate_snapshot' => 'integer',
            'base_wage' => 'integer',
            'overtime_wage' => 'integer',
            'deduction_amount' => 'integer',
            'total_wage' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'project_id');
    }

    /**
     * @return BelongsTo<ConstructionWorker, $this>
     */
    public function worker(): BelongsTo
    {
        return $this->belongsTo(ConstructionWorker::class, 'worker_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }
}
