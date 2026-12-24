<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'ref_no', 'project_id', 'period_start', 'period_end', 'payment_date', 'cycle_type', 'account_id',
    'gross_total', 'pph21_total', 'other_deduction_total', 'kasbon_deduction_total', 'net_paid_total',
    'notes', 'transaction_id', 'created_by',
])]
class ConstructionWagePayroll extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'period_start' => 'date',
            'period_end' => 'date',
            'payment_date' => 'date',
            'gross_total' => 'integer',
            'pph21_total' => 'integer',
            'other_deduction_total' => 'integer',
            'kasbon_deduction_total' => 'integer',
            'net_paid_total' => 'integer',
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
     * @return BelongsTo<ConstructionAccount, $this>
     */
    public function account(): BelongsTo
    {
        return $this->belongsTo(ConstructionAccount::class, 'account_id');
    }

    /**
     * @return BelongsTo<ConstructionTransaction, $this>
     */
    public function transaction(): BelongsTo
    {
        return $this->belongsTo(ConstructionTransaction::class, 'transaction_id');
    }

    /**
     * @return HasMany<ConstructionWagePayrollItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(ConstructionWagePayrollItem::class, 'payroll_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
