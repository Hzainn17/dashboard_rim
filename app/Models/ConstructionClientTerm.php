<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'project_id', 'name', 'percentage', 'amount', 'target_date', 'notes', 'sort_order',
])]
class ConstructionClientTerm extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'percentage' => 'float',
            'amount' => 'integer',
            'target_date' => 'date',
            'sort_order' => 'integer',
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
     * @return HasMany<ConstructionClientPayment, $this>
     */
    public function payments(): HasMany
    {
        return $this->hasMany(ConstructionClientPayment::class, 'term_id')->orderByDesc('payment_date')->orderByDesc('id');
    }

    public function paidAmount(): int
    {
        if ($this->relationLoaded('payments')) {
            return (int) $this->payments->sum('amount');
        }

        return (int) $this->payments()->sum('amount');
    }

    public function remainingAmount(): int
    {
        return max(0, (int) $this->amount - $this->paidAmount());
    }

    public function computedStatus(): string
    {
        $paid = $this->paidAmount();
        if ($paid <= 0) {
            return 'unpaid';
        }

        if ($paid >= (int) $this->amount && (int) $this->amount > 0) {
            return 'paid';
        }

        return 'partial';
    }
}
