<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'subcontract_id', 'progress_date', 'progress_percent', 'notes', 'created_by',
])]
class ConstructionSubcontractProgress extends Model
{
    protected $table = 'construction_subcontract_progresses';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'progress_date' => 'date',
            'progress_percent' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<ConstructionSubcontract, $this>
     */
    public function subcontract(): BelongsTo
    {
        return $this->belongsTo(ConstructionSubcontract::class, 'subcontract_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
