<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'purchase_id', 'material_id', 'material_name', 'category',
    'quantity', 'unit', 'unit_price', 'discount_amount', 'total_price',
])]
class ConstructionPurchaseItem extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'quantity' => 'float',
            'unit_price' => 'integer',
            'discount_amount' => 'integer',
            'total_price' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<ConstructionPurchase, $this>
     */
    public function purchase(): BelongsTo
    {
        return $this->belongsTo(ConstructionPurchase::class, 'purchase_id');
    }

    /**
     * @return BelongsTo<ConstructionMaterial, $this>
     */
    public function material(): BelongsTo
    {
        return $this->belongsTo(ConstructionMaterial::class, 'material_id');
    }
}
