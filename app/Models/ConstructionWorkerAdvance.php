<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'ref_no', 'project_id', 'worker_id', 'account_id', 'advance_date',
    'amount', 'repaid_amount', 'notes', 'transaction_id', 'created_by',
])]
class ConstructionWorkerAdvance extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'advance_date' => 'date',
            'amount' => 'integer',
            'repaid_amount' => 'integer',
        ];
    }

    public function remainingAmount(): int
    {
        return max(0, (int) $this->amount - (int) $this->repaid_amount);
    }

    public function computedStatus(): string
    {
        if ((int) $this->repaid_amount <= 0) {
            return 'unpaid';
        }

        if ($this->remainingAmount() <= 0) {
            return 'settled';
        }

        return 'partial';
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
     * @return HasMany<ConstructionAdvanceDeduction, $this>
     */
    public function deductions(): HasMany
    {
        return $this->hasMany(ConstructionAdvanceDeduction::class, 'advance_id');
    }
}
