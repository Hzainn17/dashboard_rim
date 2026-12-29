<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'project_id',
    'material_id',
    'code',
    'name',
    'category',
    'unit',
    'quantity',
    'avg_unit_price',
    'total_value',
    'purchase_date',
    'source',
])]
class ConstructionProjectMaterialImport extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'quantity' => 'float',
            'avg_unit_price' => 'integer',
            'total_value' => 'integer',
            'purchase_date' => 'date',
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
     * @return BelongsTo<ConstructionMaterial, $this>
     */
    public function material(): BelongsTo
    {
        return $this->belongsTo(ConstructionMaterial::class, 'material_id');
    }
}
