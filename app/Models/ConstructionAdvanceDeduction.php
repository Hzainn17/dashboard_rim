<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'advance_id', 'payroll_item_id', 'amount',
])]
class ConstructionAdvanceDeduction extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'amount' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<ConstructionWorkerAdvance, $this>
     */
    public function advance(): BelongsTo
    {
        return $this->belongsTo(ConstructionWorkerAdvance::class, 'advance_id');
    }

    /**
     * @return BelongsTo<ConstructionWagePayrollItem, $this>
     */
    public function payrollItem(): BelongsTo
    {
        return $this->belongsTo(ConstructionWagePayrollItem::class, 'payroll_item_id');
    }
}
