<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'code', 'name', 'category', 'unit', 'specification',
    'ownership_type', 'default_daily_rate', 'is_active', 'notes',
])]
class ConstructionEquipment extends Model
{
    protected $table = 'construction_equipments';

    /**
     * Standardized equipment categories matching Holsite.
     *
     * @var list<string>
     */
    public const CATEGORIES = [
        'Alat Ringan',
        'Alat Berat',
        'Scaffolding & Perancah',
        'Mesin & Generator',
        'Kendaraan & Angkut',
        'Lainnya',
    ];

    /**
     * @var array<string, string>
     */
    public const OWNERSHIP_TYPES = [
        'rental' => 'Sewa / Vendor',
        'owned' => 'Milik Sendiri',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'default_daily_rate' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    /**
     * @return HasMany<ConstructionEquipmentRental, $this>
     */
    public function rentals(): HasMany
    {
        return $this->hasMany(ConstructionEquipmentRental::class, 'equipment_id');
    }
}
