<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'subcontract_id', 'name', 'percentage', 'amount',
    'required_progress_percent', 'target_date', 'notes', 'sort_order',
])]
class ConstructionSubcontractTerm extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'percentage' => 'float',
            'amount' => 'integer',
            'required_progress_percent' => 'integer',
            'target_date' => 'date',
            'sort_order' => 'integer',
        ];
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
        if ($paid >= (int) $this->amount) {
            return 'paid';
        }

        return 'partial';
    }

    /**
     * @return BelongsTo<ConstructionSubcontract, $this>
     */
    public function subcontract(): BelongsTo
    {
        return $this->belongsTo(ConstructionSubcontract::class, 'subcontract_id');
    }

    /**
     * @return HasMany<ConstructionSubcontractPayment, $this>
     */
    public function payments(): HasMany
    {
        return $this->hasMany(ConstructionSubcontractPayment::class, 'term_id');
    }
}
