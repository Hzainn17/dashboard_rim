<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'code', 'name', 'category', 'contact_person', 'phone',
    'address', 'bank_name', 'bank_account', 'is_active', 'notes',
])]
class ConstructionSupplier extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    /**
     * @return HasMany<ConstructionPurchase, $this>
     */
    public function purchases(): HasMany
    {
        return $this->hasMany(ConstructionPurchase::class, 'supplier_id');
    }

    /**
     * @return HasMany<ConstructionDebt, $this>
     */
    public function debts(): HasMany
    {
        return $this->hasMany(ConstructionDebt::class, 'supplier_id');
    }
}
