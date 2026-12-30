<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'ref_no',
    'movement_type',
    'movement_date',
    'material_id',
    'material_name',
    'category',
    'unit',
    'from_project_id',
    'to_project_id',
    'system_qty',
    'actual_qty',
    'qty_delta',
    'notes',
    'created_by',
])]
class ConstructionMaterialMovement extends Model
{
    public const TYPE_OPNAME = 'opname';

    public const TYPE_TRANSFER = 'transfer';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'movement_date' => 'date',
            'system_qty' => 'float',
            'actual_qty' => 'float',
            'qty_delta' => 'float',
        ];
    }

    /**
     * @return BelongsTo<ConstructionMaterial, $this>
     */
    public function material(): BelongsTo
    {
        return $this->belongsTo(ConstructionMaterial::class, 'material_id');
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function fromProject(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'from_project_id');
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function toProject(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'to_project_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
