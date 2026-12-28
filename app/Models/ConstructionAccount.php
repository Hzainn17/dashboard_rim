<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'code', 'name', 'account_type', 'instrument_type', 'card_color', 'bank_name',
    'account_number', 'account_holder', 'opening_balance', 'project_id', 'is_active', 'notes',
])]
class ConstructionAccount extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'opening_balance' => 'integer',
            'is_active' => 'boolean',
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
     * @return HasMany<ConstructionTransaction, $this>
     */
    public function transactions(): HasMany
    {
        return $this->hasMany(ConstructionTransaction::class, 'account_id');
    }
}
