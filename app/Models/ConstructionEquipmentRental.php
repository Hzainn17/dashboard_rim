<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable([
    'ref_no', 'project_id', 'equipment_id', 'equipment_name', 'supplier_id',
    'vendor_name', 'account_id', 'rental_unit', 'quantity', 'duration',
    'unit_rate', 'total_cost', 'start_date', 'end_date', 'returned_at',
    'payment_type', 'due_date', 'status', 'notes', 'receipt_url',
    'transaction_id', 'created_by',
])]
class ConstructionEquipmentRental extends Model
{
    /**
     * @var array<string, string>
     */
    public const RENTAL_UNITS = [
        'hour' => 'Jam',
        'day' => 'Hari',
        'week' => 'Minggu',
        'month' => 'Bulan',
    ];

    /**
     * @var array<string, string>
     */
    public const STATUSES = [
        'active' => 'Disewa',
        'returned' => 'Dikembalikan',
        'cancelled' => 'Dibatalkan',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'quantity' => 'float',
            'duration' => 'float',
            'unit_rate' => 'integer',
            'total_cost' => 'integer',
            'start_date' => 'date',
            'end_date' => 'date',
            'returned_at' => 'date',
            'due_date' => 'date',
        ];
    }

    public function paymentStatus(): string
    {
        if ($this->payment_type === 'cash') {
            return 'paid';
        }

        $debt = $this->relationLoaded('debt') ? $this->debt : $this->debt()->first();
        if (! $debt) {
            return 'unpaid';
        }

        return $debt->computedStatus();
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'project_id');
    }

    /**
     * @return BelongsTo<ConstructionEquipment, $this>
     */
    public function equipment(): BelongsTo
    {
        return $this->belongsTo(ConstructionEquipment::class, 'equipment_id');
    }

    /**
     * @return BelongsTo<ConstructionSupplier, $this>
     */
    public function supplier(): BelongsTo
    {
        return $this->belongsTo(ConstructionSupplier::class, 'supplier_id');
    }

    /**
     * @return BelongsTo<ConstructionAccount, $this>
     */
    public function account(): BelongsTo
    {
        return $this->belongsTo(ConstructionAccount::class, 'account_id');
    }

    /**
     * @return BelongsTo<ConstructionTransaction, $this>
     */
    public function transaction(): BelongsTo
    {
        return $this->belongsTo(ConstructionTransaction::class, 'transaction_id');
    }

    /**
     * @return HasOne<ConstructionDebt, $this>
     */
    public function debt(): HasOne
    {
        return $this->hasOne(ConstructionDebt::class, 'source_id')
            ->where('source_type', 'equipment_rental');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
