<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable([
    'ref_no', 'project_id', 'supplier_id', 'supplier_name', 'account_id',
    'purchase_date', 'invoice_number', 'payment_type', 'due_date',
    'subtotal', 'discount_type', 'discount_value', 'discount_amount', 'total_amount',
    'notes', 'receipt_url', 'receipt_urls', 'transaction_id', 'created_by',
])]
class ConstructionPurchase extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'purchase_date' => 'date',
            'due_date' => 'date',
            'subtotal' => 'integer',
            'discount_value' => 'float',
            'discount_amount' => 'integer',
            'total_amount' => 'integer',
            'receipt_urls' => 'array',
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
     * @return HasMany<ConstructionPurchaseItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(ConstructionPurchaseItem::class, 'purchase_id')->orderBy('id');
    }

    /**
     * @return HasOne<ConstructionDebt, $this>
     */
    public function debt(): HasOne
    {
        return $this->hasOne(ConstructionDebt::class, 'source_id')->where('source_type', 'purchase');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * @return list<string>
     */
    public function resolvedReceiptUrls(): array
    {
        $urls = [];
        if (is_array($this->receipt_urls)) {
            foreach ($this->receipt_urls as $u) {
                $clean = trim((string) $u);
                if ($clean !== '' && ! in_array($clean, $urls, true)) {
                    $urls[] = $clean;
                }
            }
        }
        $single = trim((string) ($this->receipt_url ?? ''));
        if ($single !== '' && ! in_array($single, $urls, true)) {
            array_unshift($urls, $single);
        }

        return array_values(array_slice($urls, 0, 5));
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
}
