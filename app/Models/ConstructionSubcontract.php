<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'ref_no', 'project_id', 'supplier_id', 'vendor_name', 'contract_type',
    'payment_type', 'scope_title', 'scope_notes', 'contract_value', 'retention_percent',
    'progress_percent', 'start_date', 'end_date', 'payment_schedule_date',
    'status', 'attachments', 'created_by',
])]
class ConstructionSubcontract extends Model
{
    /**
     * @var array<string, string>
     */
    public const CONTRACT_TYPES = [
        'borongan' => 'Borongan',
        'volume' => 'Harga Satuan / Volume',
        'lumpsum' => 'Lump Sum',
    ];

    /**
     * @var array<string, string>
     */
    public const PAYMENT_TYPES = [
        'termin' => 'Bertahap (Termin)',
        'direct' => 'Bayar Lunas (Direct Payment)',
    ];

    /**
     * @var array<string, string>
     */
    public const STATUSES = [
        'active' => 'Aktif',
        'completed' => 'Selesai',
        'cancelled' => 'Dibatalkan',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'contract_value' => 'integer',
            'retention_percent' => 'float',
            'progress_percent' => 'integer',
            'start_date' => 'date',
            'end_date' => 'date',
            'payment_schedule_date' => 'date',
            'attachments' => 'array',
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
        return max(0, (int) $this->contract_value - $this->paidAmount());
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'project_id');
    }

    /**
     * @return BelongsTo<ConstructionSupplier, $this>
     */
    public function supplier(): BelongsTo
    {
        return $this->belongsTo(ConstructionSupplier::class, 'supplier_id');
    }

    /**
     * @return HasMany<ConstructionSubcontractTerm, $this>
     */
    public function terms(): HasMany
    {
        return $this->hasMany(ConstructionSubcontractTerm::class, 'subcontract_id')->orderBy('sort_order')->orderBy('id');
    }

    /**
     * @return HasMany<ConstructionSubcontractProgress, $this>
     */
    public function progressLogs(): HasMany
    {
        return $this->hasMany(ConstructionSubcontractProgress::class, 'subcontract_id')->orderByDesc('progress_date')->orderByDesc('id');
    }

    /**
     * @return HasMany<ConstructionSubcontractPayment, $this>
     */
    public function payments(): HasMany
    {
        return $this->hasMany(ConstructionSubcontractPayment::class, 'subcontract_id')->orderByDesc('payment_date')->orderByDesc('id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
