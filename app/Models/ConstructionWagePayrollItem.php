<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'payroll_id', 'worker_id', 'worker_name', 'role_label', 'days_worked',
    'overtime_hours', 'base_wage', 'overtime_wage', 'bonus_amount',
    'gross_wage', 'pph21_amount', 'other_deduction', 'kasbon_deduction', 'net_wage', 'notes',
])]
class ConstructionWagePayrollItem extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'days_worked' => 'float',
            'overtime_hours' => 'float',
            'base_wage' => 'integer',
            'overtime_wage' => 'integer',
            'bonus_amount' => 'integer',
            'gross_wage' => 'integer',
            'pph21_amount' => 'integer',
            'other_deduction' => 'integer',
            'kasbon_deduction' => 'integer',
            'net_wage' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<ConstructionWagePayroll, $this>
     */
    public function payroll(): BelongsTo
    {
        return $this->belongsTo(ConstructionWagePayroll::class, 'payroll_id');
    }

    /**
     * @return BelongsTo<ConstructionWorker, $this>
     */
    public function worker(): BelongsTo
    {
        return $this->belongsTo(ConstructionWorker::class, 'worker_id');
    }

    /**
     * @return HasMany<ConstructionAdvanceDeduction, $this>
     */
    public function advanceDeductions(): HasMany
    {
        return $this->hasMany(ConstructionAdvanceDeduction::class, 'payroll_item_id');
    }
}
