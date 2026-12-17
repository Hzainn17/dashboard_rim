<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'ref_no', 'project_id', 'direction', 'category', 'supplier_id', 'counterparty_name',
    'reference_number', 'transaction_date', 'due_date', 'total_amount', 'paid_amount',
    'notes', 'source_type', 'source_id', 'created_by',
])]
class ConstructionDebt extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'transaction_date' => 'date',
            'due_date' => 'date',
            'total_amount' => 'integer',
            'paid_amount' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    /**
     * @return BelongsTo<ConstructionSupplier, $this>
     */
    public function supplier(): BelongsTo
    {
        return $this->belongsTo(ConstructionSupplier::class, 'supplier_id');
    }

    /**
     * @return HasMany<ConstructionDebtPayment, $this>
     */
    public function payments(): HasMany
    {
        return $this->hasMany(ConstructionDebtPayment::class, 'debt_id')->orderByDesc('payment_date')->orderByDesc('id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function remainingAmount(): int
    {
        return max(0, (int) $this->total_amount - (int) $this->paid_amount);
    }

    public function computedStatus(): string
    {
        if ((int) $this->paid_amount <= 0) {
            return 'unpaid';
        }

        if ((int) $this->paid_amount >= (int) $this->total_amount && (int) $this->total_amount > 0) {
            return 'paid';
        }

        return 'partial';
    }
}
