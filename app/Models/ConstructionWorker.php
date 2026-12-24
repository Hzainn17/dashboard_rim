<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'code', 'name', 'role_type', 'specialty', 'phone', 'id_number',
    'address', 'daily_rate', 'overtime_hourly_rate', 'is_active', 'notes',
])]
class ConstructionWorker extends Model
{
    /**
     * Standardized construction field worker roles.
     *
     * @var array<string, string>
     */
    public const ROLE_TYPES = [
        'mandor' => 'Mandor',
        'tukang' => 'Tukang',
        'kenek' => 'Kenek / Pembantu',
        'operator' => 'Operator Alat',
        'lainnya' => 'Lainnya',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'daily_rate' => 'integer',
            'overtime_hourly_rate' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    /**
     * @return HasMany<ConstructionProjectWorker, $this>
     */
    public function projectAssignments(): HasMany
    {
        return $this->hasMany(ConstructionProjectWorker::class, 'worker_id');
    }

    /**
     * @return HasMany<ConstructionWorkerAttendance, $this>
     */
    public function attendances(): HasMany
    {
        return $this->hasMany(ConstructionWorkerAttendance::class, 'worker_id');
    }

    /**
     * @return HasMany<ConstructionWorkerAdvance, $this>
     */
    public function advances(): HasMany
    {
        return $this->hasMany(ConstructionWorkerAdvance::class, 'worker_id');
    }

    /**
     * @return HasMany<ConstructionWagePayrollItem, $this>
     */
    public function payrollItems(): HasMany
    {
        return $this->hasMany(ConstructionWagePayrollItem::class, 'worker_id');
    }
}
