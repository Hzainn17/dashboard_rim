<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable([
    'code', 'name', 'category', 'unit', 'default_price', 'is_active', 'notes',
])]
class ConstructionMaterial extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'default_price' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}
