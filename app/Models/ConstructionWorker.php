<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'code', 'name', 'role_type', 'specialty', 'phone', 'id_number',
    'address', 'daily_rate', 'overtime_hourly_rate', 'pay_cycle',
    'employment_type', 'ptkp_status', 'bank_name', 'bank_account',
    'bank_account_holder', 'is_active', 'notes',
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
        'pengawas' => 'Pengawas Lapangan',
        'arsitek' => 'Arsitek / Drafter',
        'admin_proyek' => 'Admin Proyek',
        'lainnya' => 'Lainnya',
    ];

    /**
     * Pay cycle options.
     *
     * @var array<string, string>
     */
    public const PAY_CYCLES = [
        'daily' => 'Per Hari',
        'monthly' => 'Per Bulan',
    ];

    /**
     * Employment contract type options.
     *
     * @var array<string, string>
     */
    public const EMPLOYMENT_TYPES = [
        'harian' => 'Harian Lepas',
        'tetap' => 'Pekerja Tetap',
        'kontrak' => 'Kontrak Proyek',
    ];

    /**
     * Indonesian PTKP statuses for PPh 21 reference.
     *
     * @var list<string>
     */
    public const PTKP_OPTIONS = [
        'TK/0', 'TK/1', 'TK/2', 'TK/3',
        'K/0', 'K/1', 'K/2', 'K/3',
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
