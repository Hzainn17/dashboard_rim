<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'ref_no', 'project_id', 'subcontract_id', 'term_id', 'account_id',
    'payment_date', 'amount', 'reference_number', 'notes', 'proof_url', 'proof_urls',
    'transaction_id', 'created_by',
])]
class ConstructionSubcontractPayment extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'payment_date' => 'date',
            'amount' => 'integer',
            'proof_urls' => 'array',
        ];
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'project_id');
    }

    /**
     * @return BelongsTo<ConstructionSubcontract, $this>
     */
    public function subcontract(): BelongsTo
    {
        return $this->belongsTo(ConstructionSubcontract::class, 'subcontract_id');
    }

    /**
     * @return BelongsTo<ConstructionSubcontractTerm, $this>
     */
    public function term(): BelongsTo
    {
        return $this->belongsTo(ConstructionSubcontractTerm::class, 'term_id');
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
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
