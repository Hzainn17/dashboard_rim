<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'ref_no', 'account_id', 'target_account_id', 'project_id', 'target_project_id',
    'transaction_date', 'type', 'category', 'amount', 'description',
    'receipt_url', 'source_type', 'source_id', 'created_by',
])]
class ConstructionTransaction extends Model
{
    /**
     * Standardized expense & income categories matching construction operations.
     *
     * @var array<string, string>
     */
    public const CATEGORIES = [
        'pembelian_material' => 'Pembelian Material',
        'gaji_upah' => 'Gaji & Upah',
        'subkon' => 'Pekerjaan Subkon',
        'sewa_alat' => 'Sewa Alat',
        'kasbon' => 'Kasbon Pekerja',
        'operasional' => 'Operasional',
        'pembayaran_klien' => 'Pembayaran Klien',
        'alokasi_dana' => 'Alokasi / Top-Up Kas',
        'lainnya' => 'Lainnya',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'transaction_date' => 'date',
            'amount' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<ConstructionAccount, $this>
     */
    public function account(): BelongsTo
    {
        return $this->belongsTo(ConstructionAccount::class, 'account_id');
    }

    /**
     * @return BelongsTo<ConstructionAccount, $this>
     */
    public function targetAccount(): BelongsTo
    {
        return $this->belongsTo(ConstructionAccount::class, 'target_account_id');
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'project_id');
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function targetProject(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'target_project_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
