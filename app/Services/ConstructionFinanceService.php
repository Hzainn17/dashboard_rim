<?php

namespace App\Services;

use App\Models\ConstructionAccount;
use App\Models\ConstructionClientPayment;
use App\Models\ConstructionClientTerm;
use App\Models\ConstructionDebt;
use App\Models\ConstructionDebtPayment;
use App\Models\ConstructionMaterial;
use App\Models\ConstructionMaterialMovement;
use App\Models\ConstructionProjectMaterialImport;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionPurchaseItem;
use App\Models\ConstructionSupplier;
use App\Models\ConstructionTransaction;
use App\Models\Project;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ConstructionFinanceService
{
    /**
     * Generate sequential entity code (e.g. PRJ-001, BNK-0001, KAS-0001, SUP-001, ITM-001).
     */
    public function nextCode(string $table, string $column, string $prefix, int $pad = 3): string
    {
        $existing = DB::table($table)
            ->where($column, 'like', $prefix.'-%')
            ->pluck($column);

        $max = 0;
        foreach ($existing as $code) {
            if (preg_match('/-(\d+)$/', (string) $code, $matches) === 1) {
                $num = (int) $matches[1];
                if ($num > $max) {
                    $max = $num;
                }
            }
        }

        return $prefix.'-'.str_pad((string) ($max + 1), $pad, '0', STR_PAD_LEFT);
    }

    /**
     * Generate sequential monthly transaction reference (e.g. BK-1226-0001, PRC-1226-0001, KWT-1226-0001, HUT-1226-0001).
     */
    public function nextMonthlyRef(string $table, string $prefix, Carbon $date): string
    {
        $mmyy = $date->format('my');
        $fullPrefix = "{$prefix}-{$mmyy}-";

        $existing = DB::table($table)
            ->where('ref_no', 'like', $fullPrefix.'%')
            ->pluck('ref_no');

        $max = 0;
        foreach ($existing as $ref) {
            if (preg_match('/-(\d+)$/', (string) $ref, $matches) === 1) {
                $num = (int) $matches[1];
                if ($num > $max) {
                    $max = $num;
                }
            }
        }

        return $fullPrefix.str_pad((string) ($max + 1), 4, '0', STR_PAD_LEFT);
    }

    /**
     * Store uploaded receipt/proof image or PDF in public/uploads/construction.
     */
    public function storeUpload(?UploadedFile $file, string $prefix): ?string
    {
        if (! $file) {
            return null;
        }

        $dir = public_path('uploads/construction');
        File::ensureDirectoryExists($dir);

        $ext = strtolower($file->getClientOriginalExtension() ?: $file->guessExtension() ?: 'jpg');
        $filename = $prefix.'_'.time().'_'.Str::lower(Str::random(6)).'.'.$ext;
        $file->move($dir, $filename);

        return "/uploads/construction/{$filename}";
    }

    /**
     * Record a manual Bank/Petty-Cash transaction (income, expense, transfer, or virtual allocation).
     *
     * @param  array<string, mixed>  $data
     */
    public function recordTransaction(array $data, ?int $userId = null): ConstructionTransaction
    {
        return DB::transaction(function () use ($data, $userId): ConstructionTransaction {
            $date = Carbon::parse((string) $data['transaction_date']);
            $refPrefix = ($data['type'] ?? '') === 'transfer' ? 'TRF' : 'BK';

            return ConstructionTransaction::query()->create([
                'ref_no' => $data['ref_no'] ?? $this->nextMonthlyRef('construction_transactions', $refPrefix, $date),
                'account_id' => (int) $data['account_id'],
                'target_account_id' => ! empty($data['target_account_id']) ? (int) $data['target_account_id'] : null,
                'project_id' => ! empty($data['project_id']) ? (int) $data['project_id'] : null,
                'target_project_id' => ! empty($data['target_project_id']) ? (int) $data['target_project_id'] : null,
                'transaction_date' => $date->format('Y-m-d'),
                'type' => (string) $data['type'],
                'category' => (string) ($data['category'] ?? 'operasional'),
                'amount' => (int) $data['amount'],
                'description' => trim((string) $data['description']),
                'receipt_url' => $data['receipt_url'] ?? null,
                'source_type' => $data['source_type'] ?? null,
                'source_id' => $data['source_id'] ?? null,
                'created_by' => $userId,
            ]);
        });
    }

    /**
     * Record a material purchase (POS or Bulk Nota) with single-entry propagation:
     * - Cash purchase -> posts expense in construction_transactions
     * - Credit purchase -> posts payable in construction_debts
     *
     * @param  array<string, mixed>  $data
     */
    public function recordPurchase(array $data, ?int $userId = null): ConstructionPurchase
    {
        return DB::transaction(function () use ($data, $userId): ConstructionPurchase {
            $date = Carbon::parse((string) $data['purchase_date']);
            $projectId = (int) $data['project_id'];
            $supplier = ! empty($data['supplier_id'])
                ? ConstructionSupplier::query()->find((int) $data['supplier_id'])
                : null;
            $supplierName = trim((string) ($data['supplier_name'] ?? $supplier?->name ?? 'Supplier Umum'));
            if ($supplierName === '') {
                $supplierName = 'Supplier Umum';
            }

            /** @var list<array<string, mixed>> $rawItems */
            $rawItems = $data['items'] ?? [];
            $preparedItems = [];
            $subtotal = 0;

            foreach ($rawItems as $raw) {
                $material = ! empty($raw['material_id'])
                    ? ConstructionMaterial::query()->find((int) $raw['material_id'])
                    : null;
                $qty = max(0.01, (float) ($raw['quantity'] ?? 1));
                $unitPrice = max(0, (int) round((float) ($raw['unit_price'] ?? $material?->default_price ?? 0)));
                $itemDiscount = max(0, (int) round((float) ($raw['discount_amount'] ?? 0)));
                $lineTotal = max(0, (int) round($qty * $unitPrice) - $itemDiscount);
                $subtotal += $lineTotal;

                $preparedItems[] = [
                    'material_id' => $material?->id,
                    'material_name' => trim((string) ($raw['material_name'] ?? $material?->name ?? 'Material Proyek')),
                    'category' => trim((string) ($raw['category'] ?? $material?->category ?? 'Material')),
                    'quantity' => $qty,
                    'unit' => trim((string) ($raw['unit'] ?? $material?->unit ?? 'Pcs')),
                    'unit_price' => $unitPrice,
                    'discount_amount' => $itemDiscount,
                    'total_price' => $lineTotal,
                ];
            }

            $discountType = ($data['discount_type'] ?? 'fixed') === 'percent' ? 'percent' : 'fixed';
            $discountValue = max(0, (float) ($data['discount_value'] ?? 0));
            $discountAmount = $discountType === 'percent'
                ? (int) round($subtotal * min(100, $discountValue) / 100)
                : min($subtotal, (int) round($discountValue));
            $totalAmount = max(0, $subtotal - $discountAmount);

            $receiptUrls = $this->normalizeReceiptUrls(
                is_array($data['receipt_urls'] ?? null) ? $data['receipt_urls'] : [],
                isset($data['receipt_url']) ? (string) $data['receipt_url'] : null,
            );
            $primaryReceiptUrl = $receiptUrls[0] ?? null;

            $hasExplicitPaidAmount = array_key_exists('paid_amount', $data) && $data['paid_amount'] !== null && $data['paid_amount'] !== '';
            $upfrontPaidAmount = 0;

            if ($hasExplicitPaidAmount) {
                $upfrontPaidAmount = max(0, min($totalAmount, (int) $data['paid_amount']));
                $paymentType = ($totalAmount > 0 && $upfrontPaidAmount >= $totalAmount) ? 'cash' : 'credit';
            } else {
                $paymentType = ($data['payment_type'] ?? 'cash') === 'credit' ? 'credit' : 'cash';
            }

            $refNo = $this->nextMonthlyRef('construction_purchases', 'PRC', $date);

            $purchase = ConstructionPurchase::query()->create([
                'ref_no' => $refNo,
                'project_id' => $projectId,
                'supplier_id' => $supplier?->id,
                'supplier_name' => $supplierName,
                'account_id' => $paymentType === 'cash' && ! empty($data['account_id']) ? (int) $data['account_id'] : null,
                'purchase_date' => $date->format('Y-m-d'),
                'invoice_number' => ! empty($data['invoice_number']) ? trim((string) $data['invoice_number']) : null,
                'payment_type' => $paymentType,
                'due_date' => $paymentType === 'credit' && ! empty($data['due_date'])
                    ? Carbon::parse((string) $data['due_date'])->format('Y-m-d')
                    : null,
                'subtotal' => $subtotal,
                'discount_type' => $discountType,
                'discount_value' => $discountValue,
                'discount_amount' => $discountAmount,
                'total_amount' => $totalAmount,
                'notes' => ! empty($data['notes']) ? trim((string) $data['notes']) : null,
                'receipt_url' => $primaryReceiptUrl,
                'receipt_urls' => $receiptUrls !== [] ? $receiptUrls : null,
                'created_by' => $userId,
            ]);

            foreach ($preparedItems as $item) {
                $purchase->items()->create($item);
            }

            $itemCount = count($preparedItems);
            $firstLabel = $preparedItems[0]['material_name'] ?? 'Material';
            $summaryDesc = "Belanja Material ({$supplierName}) — {$firstLabel}".($itemCount > 1 ? ' +'.($itemCount - 1).' item' : '');

            if ($paymentType === 'cash' && $purchase->account_id && $totalAmount > 0) {
                $tx = $this->recordTransaction([
                    'ref_no' => $refNo,
                    'account_id' => $purchase->account_id,
                    'project_id' => $projectId,
                    'transaction_date' => $date->format('Y-m-d'),
                    'type' => 'expense',
                    'category' => 'pembelian_material',
                    'amount' => $totalAmount,
                    'description' => $summaryDesc,
                    'receipt_url' => $primaryReceiptUrl,
                    'source_type' => 'purchase',
                    'source_id' => $purchase->id,
                ], $userId);

                $purchase->update(['transaction_id' => $tx->id]);
            } elseif ($paymentType === 'credit' && $totalAmount > 0) {
                $debt = ConstructionDebt::query()->create([
                    'ref_no' => $this->nextMonthlyRef('construction_debts', 'HUT', $date),
                    'project_id' => $projectId,
                    'direction' => 'payable',
                    'category' => 'supplier',
                    'supplier_id' => $supplier?->id,
                    'counterparty_name' => $supplierName,
                    'reference_number' => $purchase->invoice_number ?: $refNo,
                    'transaction_date' => $date->format('Y-m-d'),
                    'due_date' => $purchase->due_date?->format('Y-m-d') ?? $date->copy()->addDays(14)->format('Y-m-d'),
                    'total_amount' => $totalAmount,
                    'paid_amount' => 0,
                    'notes' => $summaryDesc.($purchase->notes ? " · {$purchase->notes}" : ''),
                    'source_type' => 'purchase',
                    'source_id' => $purchase->id,
                    'created_by' => $userId,
                ]);

                if ($hasExplicitPaidAmount && $upfrontPaidAmount > 0 && ! empty($data['account_id'])) {
                    $this->recordDebtPayment($debt, [
                        'account_id' => (int) $data['account_id'],
                        'payment_date' => $date->format('Y-m-d'),
                        'amount' => $upfrontPaidAmount,
                        'reference_number' => $purchase->invoice_number ?: $refNo,
                        'notes' => 'Pembayaran awal',
                        'proof_url' => $primaryReceiptUrl,
                    ], $userId);
                }
            }

            return $purchase->load(['items', 'debt.payments', 'transaction']);
        });
    }

    /**
     * Update an existing purchase and keep its items, receipts, and linked transaction/debt in sync.
     *
     * @param  array<string, mixed>  $data
     */
    public function updatePurchase(ConstructionPurchase $purchase, array $data, ?int $userId = null): ConstructionPurchase
    {
        return DB::transaction(function () use ($purchase, $data, $userId): ConstructionPurchase {
            $date = Carbon::parse((string) $data['purchase_date']);
            $supplier = ! empty($data['supplier_id'])
                ? ConstructionSupplier::query()->find((int) $data['supplier_id'])
                : null;
            $supplierName = trim((string) ($data['supplier_name'] ?? $supplier?->name ?? $purchase->supplier_name));
            if ($supplierName === '') {
                $supplierName = 'Supplier Umum';
            }

            /** @var list<array<string, mixed>> $rawItems */
            $rawItems = $data['items'] ?? [];
            $preparedItems = [];
            $subtotal = 0;

            foreach ($rawItems as $raw) {
                $material = ! empty($raw['material_id'])
                    ? ConstructionMaterial::query()->find((int) $raw['material_id'])
                    : null;
                $qty = max(0.01, (float) ($raw['quantity'] ?? 1));
                $unitPrice = max(0, (int) round((float) ($raw['unit_price'] ?? $material?->default_price ?? 0)));
                $itemDiscount = max(0, (int) round((float) ($raw['discount_amount'] ?? 0)));
                $lineTotal = max(0, (int) round($qty * $unitPrice) - $itemDiscount);
                $subtotal += $lineTotal;

                $preparedItems[] = [
                    'material_id' => $material?->id,
                    'material_name' => trim((string) ($raw['material_name'] ?? $material?->name ?? 'Material Proyek')),
                    'category' => trim((string) ($raw['category'] ?? $material?->category ?? 'Material')),
                    'quantity' => $qty,
                    'unit' => trim((string) ($raw['unit'] ?? $material?->unit ?? 'Pcs')),
                    'unit_price' => $unitPrice,
                    'discount_amount' => $itemDiscount,
                    'total_price' => $lineTotal,
                ];
            }

            $discountType = ($data['discount_type'] ?? $purchase->discount_type ?? 'fixed') === 'percent' ? 'percent' : 'fixed';
            $discountValue = max(0, (float) ($data['discount_value'] ?? 0));
            $discountAmount = $discountType === 'percent'
                ? (int) round($subtotal * min(100, $discountValue) / 100)
                : min($subtotal, (int) round($discountValue));
            $totalAmount = max(0, $subtotal - $discountAmount);

            $debt = $purchase->payment_type === 'credit'
                ? ConstructionDebt::query()
                    ->where('source_type', 'purchase')
                    ->where('source_id', $purchase->id)
                    ->first()
                : null;

            if ($debt && $totalAmount < (int) $debt->paid_amount) {
                throw ValidationException::withMessages([
                    'total_amount' => 'Total belanja tidak boleh lebih kecil dari jumlah yang sudah dibayar (Rp '.number_format((int) $debt->paid_amount, 0, ',', '.').').',
                ]);
            }

            $receiptUrls = $this->normalizeReceiptUrls(
                is_array($data['receipt_urls'] ?? null) ? $data['receipt_urls'] : [],
                null,
            );
            $primaryReceiptUrl = $receiptUrls[0] ?? null;

            $newAccountId = $purchase->payment_type === 'cash'
                ? (! empty($data['account_id']) ? (int) $data['account_id'] : $purchase->account_id)
                : null;

            $purchase->update([
                'supplier_id' => $supplier?->id,
                'supplier_name' => $supplierName,
                'account_id' => $newAccountId,
                'purchase_date' => $date->format('Y-m-d'),
                'invoice_number' => ! empty($data['invoice_number']) ? trim((string) $data['invoice_number']) : null,
                'due_date' => $purchase->payment_type === 'credit' && ! empty($data['due_date'])
                    ? Carbon::parse((string) $data['due_date'])->format('Y-m-d')
                    : $purchase->due_date,
                'subtotal' => $subtotal,
                'discount_type' => $discountType,
                'discount_value' => $discountValue,
                'discount_amount' => $discountAmount,
                'total_amount' => $totalAmount,
                'notes' => ! empty($data['notes']) ? trim((string) $data['notes']) : null,
                'receipt_url' => $primaryReceiptUrl,
                'receipt_urls' => $receiptUrls !== [] ? $receiptUrls : null,
            ]);

            $purchase->items()->delete();
            foreach ($preparedItems as $item) {
                $purchase->items()->create($item);
            }

            $itemCount = count($preparedItems);
            $firstLabel = $preparedItems[0]['material_name'] ?? 'Material';
            $summaryDesc = "Belanja Material ({$supplierName}) — {$firstLabel}".($itemCount > 1 ? ' +'.($itemCount - 1).' item' : '');

            if ($purchase->payment_type === 'cash') {
                if ($purchase->transaction_id && $totalAmount > 0) {
                    ConstructionTransaction::query()
                        ->whereKey($purchase->transaction_id)
                        ->update([
                            'account_id' => $newAccountId,
                            'transaction_date' => $date->format('Y-m-d'),
                            'amount' => $totalAmount,
                            'description' => $summaryDesc,
                            'receipt_url' => $primaryReceiptUrl,
                        ]);
                } elseif (! $purchase->transaction_id && $newAccountId && $totalAmount > 0) {
                    $tx = $this->recordTransaction([
                        'ref_no' => $purchase->ref_no,
                        'account_id' => $newAccountId,
                        'project_id' => $purchase->project_id,
                        'transaction_date' => $date->format('Y-m-d'),
                        'type' => 'expense',
                        'category' => 'pembelian_material',
                        'amount' => $totalAmount,
                        'description' => $summaryDesc,
                        'receipt_url' => $primaryReceiptUrl,
                        'source_type' => 'purchase',
                        'source_id' => $purchase->id,
                    ], $userId);
                    $purchase->update(['transaction_id' => $tx->id]);
                }
            } elseif ($debt) {
                $debt->update([
                    'supplier_id' => $supplier?->id,
                    'counterparty_name' => $supplierName,
                    'reference_number' => $purchase->invoice_number ?: $purchase->ref_no,
                    'transaction_date' => $date->format('Y-m-d'),
                    'due_date' => $purchase->due_date?->format('Y-m-d') ?? $debt->due_date,
                    'total_amount' => $totalAmount,
                    'notes' => $summaryDesc.($purchase->notes ? " · {$purchase->notes}" : ''),
                ]);
            }

            return $purchase->load(['items', 'debt.payments', 'transaction']);
        });
    }

    /**
     * @param  list<string>  $urls
     * @return list<string>
     */
    private function normalizeReceiptUrls(array $urls, ?string $fallbackSingle): array
    {
        $clean = [];
        foreach ($urls as $u) {
            $trimmed = trim((string) $u);
            if ($trimmed !== '' && ! in_array($trimmed, $clean, true)) {
                $clean[] = $trimmed;
            }
        }
        if ($fallbackSingle !== null && trim($fallbackSingle) !== '' && ! in_array(trim($fallbackSingle), $clean, true)) {
            array_unshift($clean, trim($fallbackSingle));
        }

        return array_values(array_slice($clean, 0, 5));
    }

    /**
     * Delete a purchase and cleanly reverse its auto-linked ledger transaction or supplier debt.
     */
    public function deletePurchase(ConstructionPurchase $purchase): void
    {
        DB::transaction(function () use ($purchase): void {
            if ($purchase->transaction_id) {
                ConstructionTransaction::query()->where('id', $purchase->transaction_id)->delete();
            }

            $debt = ConstructionDebt::query()
                ->where('source_type', 'purchase')
                ->where('source_id', $purchase->id)
                ->first();

            if ($debt) {
                $txIds = $debt->payments()->pluck('transaction_id')->filter()->all();
                if (! empty($txIds)) {
                    ConstructionTransaction::query()->whereIn('id', $txIds)->delete();
                }
                $debt->delete();
            }

            $purchase->delete();
        });
    }

    /**
     * Record a client payment installment against a project termin -> auto-posts income to Bank/Kas ledger.
     *
     * @param  array<string, mixed>  $data
     */
    public function recordClientPayment(array $data, ?int $userId = null): ConstructionClientPayment
    {
        return DB::transaction(function () use ($data, $userId): ConstructionClientPayment {
            $term = ConstructionClientTerm::query()->with('project')->findOrFail((int) $data['term_id']);
            $date = Carbon::parse((string) $data['payment_date']);
            $amount = (int) $data['amount'];
            $refNo = $this->nextMonthlyRef('construction_client_payments', 'KWT', $date);

            $tx = $this->recordTransaction([
                'ref_no' => $refNo,
                'account_id' => (int) $data['account_id'],
                'project_id' => $term->project_id,
                'transaction_date' => $date->format('Y-m-d'),
                'type' => 'income',
                'category' => 'pembayaran_klien',
                'amount' => $amount,
                'description' => "Pembayaran Klien — {$term->name} ({$term->project->client_name})",
                'receipt_url' => $data['proof_url'] ?? null,
                'source_type' => 'client_payment',
            ], $userId);

            $payment = ConstructionClientPayment::query()->create([
                'ref_no' => $refNo,
                'project_id' => $term->project_id,
                'term_id' => $term->id,
                'account_id' => (int) $data['account_id'],
                'payment_date' => $date->format('Y-m-d'),
                'amount' => $amount,
                'reference_number' => ! empty($data['reference_number']) ? trim((string) $data['reference_number']) : null,
                'notes' => ! empty($data['notes']) ? trim((string) $data['notes']) : null,
                'proof_url' => $data['proof_url'] ?? null,
                'transaction_id' => $tx->id,
                'created_by' => $userId,
            ]);

            $tx->update(['source_id' => $payment->id]);

            return $payment;
        });
    }

    /**
     * Update an existing client payment and atomically sync/rollback its linked bank ledger transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function updateClientPayment(ConstructionClientPayment $payment, array $data, ?int $userId = null): ConstructionClientPayment
    {
        return DB::transaction(function () use ($payment, $data, $userId): ConstructionClientPayment {
            $term = ConstructionClientTerm::query()
                ->with('project')
                ->where('project_id', $payment->project_id)
                ->findOrFail((int) $data['term_id']);

            $date = Carbon::parse((string) $data['payment_date']);
            $amount = (int) $data['amount'];
            $accountId = (int) $data['account_id'];

            if (! empty($data['proof_url'])) {
                $proofUrl = (string) $data['proof_url'];
            } elseif (! empty($data['remove_proof'])) {
                $proofUrl = null;
            } else {
                $proofUrl = $payment->proof_url;
            }

            $description = "Pembayaran Klien — {$term->name} ({$term->project->client_name})";

            $tx = $payment->transaction_id
                ? ConstructionTransaction::query()->find($payment->transaction_id)
                : null;

            if ($tx) {
                $tx->update([
                    'account_id' => $accountId,
                    'transaction_date' => $date->format('Y-m-d'),
                    'amount' => $amount,
                    'description' => $description,
                    'receipt_url' => $proofUrl,
                ]);
                $txId = $tx->id;
            } else {
                $newTx = $this->recordTransaction([
                    'ref_no' => $payment->ref_no,
                    'account_id' => $accountId,
                    'project_id' => $payment->project_id,
                    'transaction_date' => $date->format('Y-m-d'),
                    'type' => 'income',
                    'category' => 'pembayaran_klien',
                    'amount' => $amount,
                    'description' => $description,
                    'receipt_url' => $proofUrl,
                    'source_type' => 'client_payment',
                    'source_id' => $payment->id,
                ], $userId);
                $txId = $newTx->id;
            }

            $payment->update([
                'term_id' => $term->id,
                'account_id' => $accountId,
                'payment_date' => $date->format('Y-m-d'),
                'amount' => $amount,
                'reference_number' => ! empty($data['reference_number']) ? trim((string) $data['reference_number']) : null,
                'notes' => ! empty($data['notes']) ? trim((string) $data['notes']) : null,
                'proof_url' => $proofUrl,
                'transaction_id' => $txId,
            ]);

            return $payment->fresh(['term', 'account', 'transaction']);
        });
    }

    /**
     * Delete a client payment and reverse its linked bank income transaction.
     */
    public function deleteClientPayment(ConstructionClientPayment $payment): void
    {
        DB::transaction(function () use ($payment): void {
            if ($payment->transaction_id) {
                ConstructionTransaction::query()->where('id', $payment->transaction_id)->delete();
            }
            $payment->delete();
        });
    }

    /**
     * Record a manual payable/receivable entry.
     *
     * @param  array<string, mixed>  $data
     */
    public function recordDebt(array $data, ?int $userId = null): ConstructionDebt
    {
        return DB::transaction(function () use ($data, $userId): ConstructionDebt {
            $date = Carbon::parse((string) $data['transaction_date']);
            $direction = ($data['direction'] ?? 'payable') === 'receivable' ? 'receivable' : 'payable';
            $prefix = $direction === 'receivable' ? 'PIU' : 'HUT';
            $recordMode = ($data['record_mode'] ?? 'opening') === 'cash_in' ? 'cash_in' : 'opening';

            $supplier = ! empty($data['supplier_id'])
                ? ConstructionSupplier::query()->find((int) $data['supplier_id'])
                : null;
            $counterparty = trim((string) ($data['counterparty_name'] ?? $supplier?->name ?? 'Pihak Ketiga'));

            $debt = ConstructionDebt::query()->create([
                'ref_no' => $this->nextMonthlyRef('construction_debts', $prefix, $date),
                'project_id' => ! empty($data['project_id']) ? (int) $data['project_id'] : null,
                'direction' => $direction,
                'category' => (string) ($data['category'] ?? 'supplier'),
                'supplier_id' => $supplier?->id,
                'counterparty_name' => $counterparty !== '' ? $counterparty : 'Pihak Ketiga',
                'reference_number' => ! empty($data['reference_number']) ? trim((string) $data['reference_number']) : null,
                'transaction_date' => $date->format('Y-m-d'),
                'due_date' => ! empty($data['due_date']) ? Carbon::parse((string) $data['due_date'])->format('Y-m-d') : null,
                'total_amount' => (int) $data['total_amount'],
                'paid_amount' => 0,
                'notes' => ! empty($data['notes']) ? trim((string) $data['notes']) : null,
                'source_type' => $data['source_type'] ?? 'manual',
                'source_id' => $data['source_id'] ?? null,
                'created_by' => $userId,
            ]);

            if ($recordMode === 'cash_in' && $direction === 'payable' && ! empty($data['account_id'])) {
                $this->recordTransaction([
                    'ref_no' => $debt->ref_no,
                    'account_id' => (int) $data['account_id'],
                    'project_id' => $debt->project_id,
                    'transaction_date' => $date->format('Y-m-d'),
                    'type' => 'income',
                    'category' => 'lainnya',
                    'amount' => (int) $debt->total_amount,
                    'description' => "Pencairan Pinjaman / Hutang Baru ({$debt->ref_no}) — {$debt->counterparty_name}",
                    'source_type' => 'debt_loan',
                    'source_id' => $debt->id,
                ], $userId);
            }

            return $debt;
        });
    }

    /**
     * Record a partial or full payment against a payable/receivable -> auto-posts to Bank/Kas ledger.
     *
     * @param  array<string, mixed>  $data
     */
    public function recordDebtPayment(ConstructionDebt $debt, array $data, ?int $userId = null): ConstructionDebtPayment
    {
        return DB::transaction(function () use ($debt, $data, $userId): ConstructionDebtPayment {
            $date = Carbon::parse((string) $data['payment_date']);
            $remaining = $debt->remainingAmount();
            $amount = min($remaining, max(1, (int) $data['amount']));

            $txCategory = match ($debt->category) {
                'supplier' => 'pembelian_material',
                'subkon' => 'subkon',
                'sewa_alat' => 'sewa_alat',
                default => 'operasional',
            };

            $tx = $this->recordTransaction([
                'account_id' => (int) $data['account_id'],
                'project_id' => $debt->project_id,
                'transaction_date' => $date->format('Y-m-d'),
                'type' => $debt->direction === 'receivable' ? 'income' : 'expense',
                'category' => $debt->direction === 'receivable' ? 'lainnya' : $txCategory,
                'amount' => $amount,
                'description' => ($debt->direction === 'receivable' ? 'Penerimaan Piutang' : 'Bayar Hutang')
                    ." ({$debt->ref_no}) — {$debt->counterparty_name}",
                'receipt_url' => $data['proof_url'] ?? null,
                'source_type' => 'debt_payment',
            ], $userId);

            $payment = ConstructionDebtPayment::query()->create([
                'debt_id' => $debt->id,
                'account_id' => (int) $data['account_id'],
                'payment_date' => $date->format('Y-m-d'),
                'amount' => $amount,
                'reference_number' => ! empty($data['reference_number']) ? trim((string) $data['reference_number']) : null,
                'notes' => ! empty($data['notes']) ? trim((string) $data['notes']) : null,
                'proof_url' => $data['proof_url'] ?? null,
                'transaction_id' => $tx->id,
                'created_by' => $userId,
            ]);

            $tx->update(['source_id' => $payment->id]);

            $debt->update([
                'paid_amount' => (int) $debt->payments()->sum('amount'),
            ]);

            return $payment;
        });
    }

    /**
     * Delete a debt installment payment, remove its linked ledger transaction, and recalculate remaining balance.
     */
    public function deleteDebtPayment(ConstructionDebt $debt, ConstructionDebtPayment $payment): void
    {
        DB::transaction(function () use ($debt, $payment): void {
            if ($payment->transaction_id) {
                ConstructionTransaction::query()->where('id', $payment->transaction_id)->delete();
            }

            $payment->delete();

            $newPaid = (int) $debt->payments()->sum('amount');
            $debt->update(['paid_amount' => $newPaid]);
        });
    }

    /**
     * Compute real-time physical balances AND Virtual Ring-Fencing breakdown (CMPNY vs PRJ-XXX) per account.
     *
     * @return array{
     *     accounts: list<array<string, mixed>>,
     *     total_cash: int,
     *     bank_cash: int,
     *     petty_cash: int,
     *     project_virtual_balances: array<int, int>,
     *     company_virtual_balance: int
     * }
     */
    public function computeAccountBalances(): array
    {
        $accounts = ConstructionAccount::query()->with('project:id,name,project_code')->orderBy('account_type')->orderBy('code')->get();
        $transactions = ConstructionTransaction::query()->get();
        $projects = Project::query()->whereIn('project_type', Project::FIELD_TYPES)->get()->keyBy('id');

        /** @var array<int, int> $physical */
        $physical = [];
        /** @var array<int, array<string, int>> $virtualByAccount */
        $virtualByAccount = [];
        /** @var array<int, int> $projectVirtual */
        $projectVirtual = [];
        $companyVirtual = 0;

        foreach ($accounts as $acc) {
            $physical[$acc->id] = (int) $acc->opening_balance;
            $bucket = $acc->project_id ? "PRJ:{$acc->project_id}" : 'CMPNY';
            $virtualByAccount[$acc->id] = [$bucket => (int) $acc->opening_balance];
            if ($acc->project_id) {
                $projectVirtual[$acc->project_id] = ($projectVirtual[$acc->project_id] ?? 0) + (int) $acc->opening_balance;
            } else {
                $companyVirtual += (int) $acc->opening_balance;
            }
        }

        foreach ($transactions as $tx) {
            $amt = (int) $tx->amount;
            $accId = (int) $tx->account_id;
            $targetAccId = $tx->target_account_id ? (int) $tx->target_account_id : null;
            $fromBucket = $tx->project_id ? "PRJ:{$tx->project_id}" : 'CMPNY';

            if ($tx->type === 'income') {
                $physical[$accId] = ($physical[$accId] ?? 0) + $amt;
                $virtualByAccount[$accId][$fromBucket] = ($virtualByAccount[$accId][$fromBucket] ?? 0) + $amt;
                if ($tx->project_id) {
                    $projectVirtual[$tx->project_id] = ($projectVirtual[$tx->project_id] ?? 0) + $amt;
                } else {
                    $companyVirtual += $amt;
                }
            } elseif ($tx->type === 'expense') {
                $physical[$accId] = ($physical[$accId] ?? 0) - $amt;
                $virtualByAccount[$accId][$fromBucket] = ($virtualByAccount[$accId][$fromBucket] ?? 0) - $amt;
                if ($tx->project_id) {
                    $projectVirtual[$tx->project_id] = ($projectVirtual[$tx->project_id] ?? 0) - $amt;
                } else {
                    $companyVirtual -= $amt;
                }
            } elseif ($tx->type === 'transfer' || $tx->type === 'allocation') {
                $destAccId = $targetAccId ?: $accId;
                $destProjectId = $tx->target_project_id !== null
                    ? (int) $tx->target_project_id
                    : ($tx->type === 'transfer' ? $tx->project_id : null);
                $toBucket = $destProjectId ? "PRJ:{$destProjectId}" : 'CMPNY';

                if ($destAccId !== $accId) {
                    $physical[$accId] = ($physical[$accId] ?? 0) - $amt;
                    $physical[$destAccId] = ($physical[$destAccId] ?? 0) + $amt;
                }

                $virtualByAccount[$accId][$fromBucket] = ($virtualByAccount[$accId][$fromBucket] ?? 0) - $amt;
                $virtualByAccount[$destAccId][$toBucket] = ($virtualByAccount[$destAccId][$toBucket] ?? 0) + $amt;

                if ($tx->project_id) {
                    $projectVirtual[$tx->project_id] = ($projectVirtual[$tx->project_id] ?? 0) - $amt;
                } else {
                    $companyVirtual -= $amt;
                }

                if ($destProjectId) {
                    $projectVirtual[$destProjectId] = ($projectVirtual[$destProjectId] ?? 0) + $amt;
                } else {
                    $companyVirtual += $amt;
                }
            }
        }

        $totalCash = 0;
        $bankCash = 0;
        $pettyCash = 0;
        $formattedAccounts = [];

        foreach ($accounts as $acc) {
            $bal = $physical[$acc->id] ?? 0;
            $totalCash += $bal;
            if ($acc->account_type === 'petty_cash') {
                $pettyCash += $bal;
            } else {
                $bankCash += $bal;
            }

            $allocations = [];
            foreach ($virtualByAccount[$acc->id] ?? [] as $bucketKey => $bucketAmount) {
                if ($bucketAmount === 0) {
                    continue;
                }

                if ($bucketKey === 'CMPNY') {
                    $allocations[] = [
                        'key' => 'CMPNY',
                        'code' => 'CMPNY',
                        'label' => 'Perusahaan / Kantor',
                        'project_id' => null,
                        'balance' => $bucketAmount,
                    ];
                } elseif (str_starts_with($bucketKey, 'PRJ:')) {
                    $pid = (int) substr($bucketKey, 4);
                    $proj = $projects->get($pid);
                    $allocations[] = [
                        'key' => $bucketKey,
                        'code' => $proj ? $proj->resolvedProjectCode() : "PRJ-{$pid}",
                        'label' => $proj ? $proj->name : "Proyek #{$pid}",
                        'project_id' => $pid,
                        'balance' => $bucketAmount,
                    ];
                }
            }

            $formattedAccounts[] = [
                'id' => $acc->id,
                'code' => $acc->code,
                'name' => $acc->name,
                'account_type' => $acc->account_type,
                'instrument_type' => $acc->instrument_type ?: ($acc->account_type === 'petty_cash' ? 'cash' : 'bank'),
                'card_color' => $acc->card_color,
                'bank_name' => $acc->bank_name,
                'account_number' => $acc->account_number,
                'account_holder' => $acc->account_holder,
                'opening_balance' => (int) $acc->opening_balance,
                'balance' => $bal,
                'project_id' => $acc->project_id,
                'project_name' => $acc->project?->name,
                'is_active' => (bool) $acc->is_active,
                'notes' => $acc->notes,
                'allocations' => $allocations,
            ];
        }

        return [
            'accounts' => $formattedAccounts,
            'total_cash' => $totalCash,
            'bank_cash' => $bankCash,
            'petty_cash' => $pettyCash,
            'project_virtual_balances' => $projectVirtual,
            'company_virtual_balance' => $companyVirtual,
        ];
    }

    /**
     * Compute comprehensive real-time metrics for a single construction project:
     * Est. Margin = Contract Value - Actual Paid Expenses - Unpaid Payables.
     *
     * @param  array<int, int>|null  $projectVirtualBalances
     * @return array<string, mixed>
     */
    public function computeProjectMetrics(Project $project, ?array $projectVirtualBalances = null): array
    {
        $contractValue = (int) ($project->estimated_budget ?? 0);
        $retentionPercent = (float) ($project->retention_percent ?? 0);
        $retentionAmount = (int) round($contractValue * ($retentionPercent / 100));

        $terms = $project->relationLoaded('constructionClientTerms')
            ? $project->constructionClientTerms
            : $project->constructionClientTerms()->with('payments')->get();

        $scheduledTermsTotal = (int) $terms->sum('amount');
        $clientPaid = (int) $project->constructionClientPayments()->sum('amount');

        $pettyCashAccounts = ConstructionAccount::query()
            ->where('account_type', 'petty_cash')
            ->get(['id', 'project_id', 'opening_balance']);
        $pettyCashIds = $pettyCashAccounts->pluck('id')->map(fn ($id): int => (int) $id)->all();
        $pettyCashBalance = (int) $pettyCashAccounts
            ->where('project_id', $project->id)
            ->sum('opening_balance');
        $pettyCashTopupMonth = 0;
        $pettyCashOutflowMonth = 0;

        $transactions = ConstructionTransaction::query()
            ->where(function ($q) use ($project): void {
                $q->where('project_id', $project->id)
                    ->orWhere('target_project_id', $project->id);
            })
            ->get();

        $totalExpenses = 0;
        $otherIncome = 0;
        $categoryTotals = [
            'pembelian_material' => 0,
            'gaji_upah' => 0,
            'subkon' => 0,
            'sewa_alat' => 0,
            'kasbon' => 0,
            'operasional' => 0,
            'lainnya' => 0,
        ];

        $thisMonthStart = Carbon::today()->startOfMonth();
        $thisMonthOutflow = 0;
        $thisMonthInflow = 0;

        foreach ($transactions as $tx) {
            $amt = (int) $tx->amount;
            $accId = (int) $tx->account_id;
            $isFromPetty = in_array($accId, $pettyCashIds, true);
            $isThisMonth = $tx->transaction_date && $tx->transaction_date->gte($thisMonthStart);

            if ($tx->project_id === $project->id && $tx->type === 'expense') {
                $totalExpenses += $amt;
                $cat = array_key_exists($tx->category, $categoryTotals) ? $tx->category : 'lainnya';
                $categoryTotals[$cat] += $amt;
                if ($isThisMonth) {
                    $thisMonthOutflow += $amt;
                }
                if ($isFromPetty) {
                    $pettyCashBalance -= $amt;
                    if ($isThisMonth) {
                        $pettyCashOutflowMonth += $amt;
                    }
                }
            } elseif ($tx->project_id === $project->id && $tx->type === 'income') {
                if ($tx->category === 'pembayaran_klien') {
                    if ($tx->source_type !== 'client_payment') {
                        $clientPaid += $amt;
                    }
                } else {
                    $otherIncome += $amt;
                }
                if ($isThisMonth) {
                    $thisMonthInflow += $amt;
                }
                if ($isFromPetty) {
                    $pettyCashBalance += $amt;
                    if ($isThisMonth) {
                        $pettyCashTopupMonth += $amt;
                    }
                }
            } elseif ($tx->type === 'transfer' || $tx->type === 'allocation') {
                $destAccId = $tx->target_account_id ? (int) $tx->target_account_id : $accId;
                $destProjectId = $tx->target_project_id !== null
                    ? (int) $tx->target_project_id
                    : ($tx->type === 'transfer' ? $tx->project_id : null);
                $isToPetty = in_array($destAccId, $pettyCashIds, true);

                $outOfProjectPetty = $tx->project_id === $project->id && $isFromPetty;
                $intoProjectPetty = $destProjectId === $project->id && $isToPetty;

                if ($outOfProjectPetty) {
                    $pettyCashBalance -= $amt;
                }
                if ($intoProjectPetty) {
                    $pettyCashBalance += $amt;
                    if ($isThisMonth && ! $outOfProjectPetty) {
                        $pettyCashTopupMonth += $amt;
                    }
                }
            }
        }

        $clientReceivable = max(0, $contractValue - $clientPaid);

        $debts = ConstructionDebt::query()
            ->where('project_id', $project->id)
            ->get();

        $unpaidPayables = 0;
        $unpaidOtherReceivables = 0;
        $dueSoonPayables = 0;
        $soonCutoff = Carbon::today()->addDays(7);

        foreach ($debts as $debt) {
            $rem = $debt->remainingAmount();
            if ($rem <= 0) {
                continue;
            }
            if ($debt->direction === 'payable') {
                $unpaidPayables += $rem;
                if ($debt->due_date && $debt->due_date->lte($soonCutoff)) {
                    $dueSoonPayables += $rem;
                }
            } else {
                $unpaidOtherReceivables += $rem;
            }
        }

        $totalInflow = $clientPaid + $otherIncome;
        $runningProfit = $totalInflow - $totalExpenses;
        $estMargin = $contractValue - $totalExpenses - $unpaidPayables;
        $estMarginPercent = $contractValue > 0 ? round(($estMargin / $contractValue) * 100, 1) : 0.0;
        $billingPercent = $contractValue > 0 ? min(100, round(($clientPaid / $contractValue) * 100, 1)) : 0.0;

        $virtualBalance = $projectVirtualBalances !== null
            ? ($projectVirtualBalances[$project->id] ?? 0)
            : ($this->computeAccountBalances()['project_virtual_balances'][$project->id] ?? 0);

        $health = 'Sehat';
        if ($contractValue > 0) {
            if ($estMargin < 0) {
                $health = 'Defisit';
            } elseif ($estMarginPercent < 15) {
                $health = 'Waspada';
            }
        }

        return [
            'contract_value' => $contractValue,
            'retention_percent' => $retentionPercent,
            'retention_amount' => $retentionAmount,
            'scheduled_terms_total' => $scheduledTermsTotal,
            'unscheduled_contract_diff' => max(0, ($contractValue - $retentionAmount) - $scheduledTermsTotal),
            'over_scheduled_diff' => max(0, $scheduledTermsTotal - max(0, $contractValue - $retentionAmount)),
            'client_paid' => $clientPaid,
            'billing_percent' => $billingPercent,
            'client_receivable' => $clientReceivable,
            'other_receivables' => $unpaidOtherReceivables,
            'total_receivable' => $clientReceivable + $unpaidOtherReceivables,
            'total_inflow' => $totalInflow,
            'total_expenses' => $totalExpenses,
            'unpaid_payables' => $unpaidPayables,
            'due_soon_payables' => $dueSoonPayables,
            'running_profit' => $runningProfit,
            'est_margin' => $estMargin,
            'est_margin_percent' => $estMarginPercent,
            'virtual_balance' => $virtualBalance,
            'free_cash' => max(0, $virtualBalance - $unpaidPayables),
            'this_month_inflow' => $thisMonthInflow,
            'this_month_outflow' => $thisMonthOutflow,
            'petty_cash_balance' => $pettyCashBalance,
            'petty_cash_topup_month' => $pettyCashTopupMonth,
            'petty_cash_outflow_month' => $pettyCashOutflowMonth,
            'expense_by_category' => $categoryTotals,
            'health' => $health,
        ];
    }

    /**
     * Auto-aggregate project material ledger directly from purchases, transfers, and stock opnames.
     *
     * @return array{
     *     items: list<array<string, mixed>>,
     *     total_spend: int,
     *     item_types_count: int,
     *     categories_count: int,
     *     total_volume: float,
     *     unpaid_material_debt: int,
     *     has_imported_recap: bool,
     *     movements: list<array<string, mixed>>,
     *     opname_count: int,
     *     transfer_count: int,
     *     last_opname_formatted: string|null
     * }
     */
    public function computeProjectMaterialInventory(Project $project): array
    {
        $importedMaterials = ConstructionProjectMaterialImport::query()
            ->where('project_id', $project->id)
            ->with('material:id,code')
            ->orderBy('id')
            ->get();

        $purchaseItems = ConstructionPurchaseItem::query()
            ->whereHas('purchase', fn ($q) => $q->where('project_id', $project->id))
            ->with(['material:id,code', 'purchase:id,purchase_date,notes,created_at'])
            ->get();

        $hasImportedRecap = $importedMaterials->isNotEmpty();
        $recapCutoff = $hasImportedRecap ? $importedMaterials->max('created_at') : null;

        /** @var array<string, array<string, mixed>> $grouped */
        $grouped = [];
        /** @var array<string, string> $nameUnitToKey */
        $nameUnitToKey = [];
        $categories = [];
        $totalSpend = 0;
        $totalVolume = 0.0;

        foreach ($importedMaterials as $imp) {
            $unitNorm = strtolower(trim($imp->unit ?: 'pcs'));
            $nameUnit = strtolower(trim($imp->name)).'|'.$unitNorm;
            $key = $imp->material_id
                ? "mat:{$imp->material_id}|{$unitNorm}"
                : 'name:'.$nameUnit;
            $nameUnitToKey[$nameUnit] = $key;

            if (! isset($grouped[$key])) {
                $grouped[$key] = [
                    'key' => $key,
                    'import_id' => $imp->id,
                    'material_id' => $imp->material_id,
                    'is_imported' => true,
                    'code' => $imp->code ?: ($imp->material?->code ?? 'CUSTOM'),
                    'name' => $imp->name,
                    'category' => $imp->category ?: 'Lainnya',
                    'unit' => $imp->unit ?: 'Pcs',
                    'total_quantity' => 0.0,
                    'total_value' => 0,
                    'transactions_count' => 0,
                    'purchase_dates' => [],
                    'transfer_in_qty' => 0.0,
                    'transfer_out_qty' => 0.0,
                    'opname_delta_qty' => 0.0,
                    'last_opname_date' => null,
                    'last_opname_formatted' => null,
                ];
            }

            $grouped[$key]['total_quantity'] += (float) $imp->quantity;
            $grouped[$key]['total_value'] += (int) $imp->total_value;
            $grouped[$key]['transactions_count']++;

            if ($imp->purchase_date) {
                $grouped[$key]['purchase_dates'][$imp->purchase_date->format('Y-m-d')] = true;
            }

            $categories[$imp->category ?: 'Lainnya'] = true;
            $totalSpend += (int) $imp->total_value;
            $totalVolume += (float) $imp->quantity;
        }

        foreach ($purchaseItems as $it) {
            $unitNorm = strtolower(trim($it->unit ?: 'pcs'));
            $nameUnit = strtolower(trim($it->material_name)).'|'.$unitNorm;
            $matchedKey = $it->material_id
                ? "mat:{$it->material_id}|{$unitNorm}"
                : ($nameUnitToKey[$nameUnit] ?? 'name:'.$nameUnit);

            $isHolsitePlaceholder = $it->material_id === null
                && mb_strtolower(trim((string) $it->unit)) === 'nota'
                && str_contains((string) ($it->purchase?->notes ?? ''), '[Holsite:#');
            $isBeforeRecapCutoff = $recapCutoff !== null
                && $it->purchase?->created_at !== null
                && $it->purchase->created_at->lte($recapCutoff);

            if ($hasImportedRecap && ($isHolsitePlaceholder || $isBeforeRecapCutoff)) {
                if ($it->purchase?->purchase_date && isset($grouped[$matchedKey])) {
                    $grouped[$matchedKey]['purchase_dates'][$it->purchase->purchase_date->format('Y-m-d')] = true;
                }

                continue;
            }

            $key = $matchedKey;
            $nameUnitToKey[$nameUnit] = $key;

            if (! isset($grouped[$key])) {
                $grouped[$key] = [
                    'key' => $key,
                    'import_id' => null,
                    'material_id' => $it->material_id,
                    'is_imported' => false,
                    'code' => $it->material?->code ?? 'CUSTOM',
                    'name' => $it->material_name,
                    'category' => $it->category ?: 'Material',
                    'unit' => $it->unit ?: 'Pcs',
                    'total_quantity' => 0.0,
                    'total_value' => 0,
                    'transactions_count' => 0,
                    'purchase_dates' => [],
                    'transfer_in_qty' => 0.0,
                    'transfer_out_qty' => 0.0,
                    'opname_delta_qty' => 0.0,
                    'last_opname_date' => null,
                    'last_opname_formatted' => null,
                ];
            }

            $grouped[$key]['total_quantity'] += (float) $it->quantity;
            $grouped[$key]['total_value'] += (int) $it->total_price;
            $grouped[$key]['transactions_count']++;

            if ($it->purchase?->purchase_date) {
                $grouped[$key]['purchase_dates'][$it->purchase->purchase_date->format('Y-m-d')] = true;
            }

            $categories[$it->category ?: 'Material'] = true;
            $totalSpend += (int) $it->total_price;
            $totalVolume += (float) $it->quantity;
        }

        $shortMonths = [
            1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
            5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
            9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
        ];
        $formatShortId = static function (?string $iso) use ($shortMonths): ?string {
            if (! $iso) {
                return null;
            }
            $c = Carbon::parse($iso);

            return $c->format('d').' '.($shortMonths[(int) $c->format('n')] ?? $c->format('M')).' '.$c->format('Y');
        };

        $movementsRaw = ConstructionMaterialMovement::query()
            ->with([
                'material:id,code',
                'fromProject:id,name,project_code',
                'toProject:id,name,project_code',
                'creator:id,name',
            ])
            ->where(function ($q) use ($project): void {
                $q->where('to_project_id', $project->id)
                    ->orWhere('from_project_id', $project->id);
            })
            ->orderBy('movement_date')
            ->orderBy('id')
            ->get();

        $opnameCount = 0;
        $transferCount = 0;
        $lastOpnameDateGlobal = null;

        foreach ($movementsRaw as $mv) {
            $unitNorm = strtolower(trim($mv->unit ?: 'pcs'));
            $nameUnit = strtolower(trim($mv->material_name)).'|'.$unitNorm;
            $matKey = $mv->material_id ? "mat:{$mv->material_id}|{$unitNorm}" : null;

            if ($matKey !== null && isset($grouped[$matKey])) {
                $key = $matKey;
            } elseif (isset($nameUnitToKey[$nameUnit]) && isset($grouped[$nameUnitToKey[$nameUnit]])) {
                $key = $nameUnitToKey[$nameUnit];
            } elseif (isset($grouped['name:'.$nameUnit])) {
                $key = 'name:'.$nameUnit;
            } else {
                $key = $matKey ?? ('name:'.$nameUnit);
                $cat = $mv->category ?: 'Material';
                $nameUnitToKey[$nameUnit] = $key;
                $grouped[$key] = [
                    'key' => $key,
                    'import_id' => null,
                    'material_id' => $mv->material_id,
                    'is_imported' => false,
                    'code' => $mv->material?->code ?? 'CUSTOM',
                    'name' => $mv->material_name,
                    'category' => $cat,
                    'unit' => $mv->unit ?: 'Pcs',
                    'total_quantity' => 0.0,
                    'total_value' => 0,
                    'transactions_count' => 0,
                    'purchase_dates' => [],
                    'transfer_in_qty' => 0.0,
                    'transfer_out_qty' => 0.0,
                    'opname_delta_qty' => 0.0,
                    'last_opname_date' => null,
                    'last_opname_formatted' => null,
                ];
                $categories[$cat] = true;
            }

            if ($mv->movement_type === ConstructionMaterialMovement::TYPE_TRANSFER) {
                $transferCount++;
                $qty = abs((float) $mv->qty_delta);
                if ((int) $mv->to_project_id === $project->id) {
                    $grouped[$key]['transfer_in_qty'] += $qty;
                }
                if ((int) $mv->from_project_id === $project->id) {
                    $grouped[$key]['transfer_out_qty'] += $qty;
                }
            } elseif ($mv->movement_type === ConstructionMaterialMovement::TYPE_OPNAME && (int) $mv->to_project_id === $project->id) {
                $opnameCount++;
                $grouped[$key]['opname_delta_qty'] += (float) $mv->qty_delta;
                $mvDateIso = $mv->movement_date?->format('Y-m-d');
                if ($mvDateIso) {
                    $grouped[$key]['last_opname_date'] = $mvDateIso;
                    $grouped[$key]['last_opname_formatted'] = $formatShortId($mvDateIso);
                    if ($lastOpnameDateGlobal === null || $mvDateIso >= $lastOpnameDateGlobal) {
                        $lastOpnameDateGlobal = $mvDateIso;
                    }
                }
            }
        }

        $items = [];
        foreach ($grouped as $row) {
            $qty = (float) $row['total_quantity'];
            $val = (int) $row['total_value'];
            $transferIn = round((float) $row['transfer_in_qty'], 2);
            $transferOut = round((float) $row['transfer_out_qty'], 2);
            $opnameDelta = round((float) $row['opname_delta_qty'], 2);
            $dates = array_keys($row['purchase_dates']);
            sort($dates);

            $firstDate = $dates[0] ?? null;
            $lastDate = $dates !== [] ? end($dates) : null;

            unset($row['purchase_dates']);
            $row['total_quantity'] = round($qty, 2);
            $row['transfer_in_qty'] = $transferIn;
            $row['transfer_out_qty'] = $transferOut;
            $row['opname_delta_qty'] = $opnameDelta;
            $row['current_qty'] = round($qty + $transferIn - $transferOut + $opnameDelta, 2);
            $row['avg_unit_price'] = $qty > 0 ? (int) round($val / $qty) : 0;
            $row['first_purchase_date'] = $firstDate;
            $row['last_purchase_date'] = $lastDate;
            $row['first_purchase_date_formatted'] = $formatShortId($firstDate);
            $row['last_purchase_date_formatted'] = $formatShortId($lastDate);
            $row['purchase_dates_count'] = count($dates);

            $items[] = $row;
        }

        usort($items, fn (array $a, array $b): int => $b['total_value'] <=> $a['total_value']);

        $movements = $movementsRaw
            ->sortByDesc(fn (ConstructionMaterialMovement $m): string => ($m->movement_date?->format('Y-m-d') ?? '').'-'.str_pad((string) $m->id, 10, '0', STR_PAD_LEFT))
            ->take(150)
            ->map(fn (ConstructionMaterialMovement $m): array => [
                'id' => $m->id,
                'ref_no' => $m->ref_no,
                'movement_type' => $m->movement_type,
                'movement_date' => $m->movement_date?->format('Y-m-d') ?? '',
                'movement_date_formatted' => $formatShortId($m->movement_date?->format('Y-m-d')) ?? '-',
                'material_id' => $m->material_id,
                'material_name' => $m->material_name,
                'category' => $m->category ?: 'Material',
                'unit' => $m->unit ?: 'Pcs',
                'from_project_id' => $m->from_project_id,
                'from_location_code' => $m->fromProject ? $m->fromProject->resolvedProjectCode() : 'KANTOR',
                'from_location_name' => $m->fromProject ? $m->fromProject->name : 'Gudang Kantor',
                'to_project_id' => $m->to_project_id,
                'to_location_code' => $m->toProject ? $m->toProject->resolvedProjectCode() : 'KANTOR',
                'to_location_name' => $m->toProject ? $m->toProject->name : 'Gudang Kantor',
                'system_qty' => (float) $m->system_qty,
                'actual_qty' => (float) $m->actual_qty,
                'qty_delta' => (float) $m->qty_delta,
                'notes' => $m->notes,
                'creator_name' => $m->creator?->name ?? 'Admin',
            ])
            ->values()
            ->all();

        $unpaidMaterialDebt = (int) ConstructionDebt::query()
            ->where('project_id', $project->id)
            ->where('direction', 'payable')
            ->where('category', 'supplier')
            ->get()
            ->sum(fn (ConstructionDebt $d): int => $d->remainingAmount());

        return [
            'items' => $items,
            'total_spend' => $totalSpend,
            'item_types_count' => count($items),
            'categories_count' => count($categories),
            'total_volume' => round($totalVolume, 2),
            'unpaid_material_debt' => $unpaidMaterialDebt,
            'has_imported_recap' => $hasImportedRecap,
            'movements' => $movements,
            'opname_count' => $opnameCount,
            'transfer_count' => $transferCount,
            'last_opname_formatted' => $formatShortId($lastOpnameDateGlobal),
        ];
    }

    /**
     * Build 12-month cashflow timeline (inflow, outflow, receivable, payable, net) for Company or a single Project.
     *
     * @return list<array{month_key: string, label: string, short_label: string, inflow: int, outflow: int, receivable: int, payable: int, net: int, status: string}>
     */
    public function computeCashflow12Months(?int $projectId = null): array
    {
        $endMonth = Carbon::today()->startOfMonth();
        $startMonth = $endMonth->copy()->subMonths(11);

        $query = ConstructionTransaction::query()
            ->whereIn('type', ['income', 'expense'])
            ->whereDate('transaction_date', '>=', $startMonth->format('Y-m-d'));

        if ($projectId !== null) {
            $query->where('project_id', $projectId);
        }

        $transactions = $query->get();

        /** @var array<string, array{inflow: int, outflow: int, receivable: int, payable: int}> $buckets */
        $buckets = [];
        $cursor = $startMonth->copy();
        for ($i = 0; $i < 12; $i++) {
            $key = $cursor->format('Y-m');
            $buckets[$key] = ['inflow' => 0, 'outflow' => 0, 'receivable' => 0, 'payable' => 0];
            $cursor->addMonth();
        }

        foreach ($transactions as $tx) {
            $key = $tx->transaction_date->format('Y-m');
            if (! isset($buckets[$key])) {
                continue;
            }
            if ($tx->type === 'income') {
                $buckets[$key]['inflow'] += (int) $tx->amount;
            } elseif ($tx->type === 'expense') {
                $buckets[$key]['outflow'] += (int) $tx->amount;
            }
        }

        $termsQuery = ConstructionClientTerm::query()
            ->with('payments')
            ->whereNotNull('target_date');
        if ($projectId !== null) {
            $termsQuery->where('project_id', $projectId);
        }
        foreach ($termsQuery->get() as $term) {
            $rem = $term->remainingAmount();
            if ($rem <= 0 || ! $term->target_date) {
                continue;
            }
            $key = $term->target_date->format('Y-m');
            if (isset($buckets[$key])) {
                $buckets[$key]['receivable'] += $rem;
            }
        }

        $debtsQuery = ConstructionDebt::query()->where('direction', 'payable');
        if ($projectId !== null) {
            $debtsQuery->where('project_id', $projectId);
        }
        foreach ($debtsQuery->get() as $debt) {
            $rem = $debt->remainingAmount();
            if ($rem <= 0) {
                continue;
            }
            $refDate = $debt->due_date ?: $debt->transaction_date;
            if (! $refDate) {
                continue;
            }
            $key = $refDate->format('Y-m');
            if (isset($buckets[$key])) {
                $buckets[$key]['payable'] += $rem;
            }
        }

        $idMonths = [
            1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
            5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
            9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
        ];

        $result = [];
        foreach ($buckets as $monthKey => $vals) {
            $date = Carbon::createFromFormat('Y-m', $monthKey);
            $shortMonth = $date ? ($idMonths[(int) $date->month] ?? $date->format('M')) : $monthKey;
            $label = $date ? "{$shortMonth} {$date->year}" : $monthKey;
            $net = $vals['inflow'] - $vals['outflow'];
            $result[] = [
                'month_key' => $monthKey,
                'label' => $label,
                'short_label' => $shortMonth,
                'inflow' => $vals['inflow'],
                'outflow' => $vals['outflow'],
                'receivable' => $vals['receivable'],
                'payable' => $vals['payable'],
                'net' => $net,
                'status' => $net >= 0 ? 'Surplus' : 'Defisit',
            ];
        }

        return $result;
    }

    /**
     * Build 6-month mini sparkline series for the 4 executive KPI cards on the Construction Dashboard.
     *
     * @param  Collection<int, Project>  $fieldProjects
     * @param  list<array{month_key: string, label: string, short_label: string, inflow: int, outflow: int, net: int, status: string}>  $cashflow12m
     * @param  array<int, int>  $receivablesByProjectId
     * @return array{
     *     portfolio: list<array{month_key: string, label: string, short_label: string, value: int}>,
     *     cash: list<array{month_key: string, label: string, short_label: string, value: int}>,
     *     receivable: list<array{month_key: string, label: string, short_label: string, value: int}>,
     *     profit: list<array{month_key: string, label: string, short_label: string, value: int}>
     * }
     */
    public function computeDashboardSparklines(
        Collection $fieldProjects,
        array $cashflow12m,
        int $currentTotalCash,
        int $currentTotalReceivable,
        int $runningProfit,
        array $receivablesByProjectId = [],
    ): array {
        $last6 = array_slice($cashflow12m, -6);
        if (empty($last6)) {
            return ['portfolio' => [], 'cash' => [], 'receivable' => [], 'profit' => []];
        }

        $portfolioBuckets = [];
        $receivableBuckets = [];
        foreach ($last6 as $pt) {
            $portfolioBuckets[$pt['month_key']] = 0;
            $receivableBuckets[$pt['month_key']] = 0;
        }

        $totalPortfolioVal = 0;
        foreach ($fieldProjects as $proj) {
            $budget = (int) ($proj->estimated_budget ?? 0);
            $totalPortfolioVal += $budget;
            $refDate = $proj->start_date ?? $proj->created_at;
            $mKey = $refDate ? Carbon::parse($refDate)->format('Y-m') : null;
            if ($mKey && array_key_exists($mKey, $portfolioBuckets)) {
                $portfolioBuckets[$mKey] += $budget;
                $receivableBuckets[$mKey] += (int) ($receivablesByProjectId[$proj->id] ?? 0);
            }
        }

        $latestKey = $last6[count($last6) - 1]['month_key'];
        if (array_sum($portfolioBuckets) === 0 && $totalPortfolioVal > 0) {
            $portfolioBuckets[$latestKey] = $totalPortfolioVal;
        }
        if (array_sum($receivableBuckets) === 0 && $currentTotalReceivable > 0) {
            $receivableBuckets[$latestKey] = $currentTotalReceivable;
        } elseif ($currentTotalReceivable > array_sum($receivableBuckets)) {
            $receivableBuckets[$latestKey] += ($currentTotalReceivable - array_sum($receivableBuckets));
        }

        // Monthly activity series for Cash (net monthly cashflow) and Running Profit (monthly project net)
        // Hovering a month bar rolls the KPI card smoothly to that month's delta; unhovering returns to the full total.
        $projectCashflow6m = [];
        foreach ($last6 as $pt) {
            $projectCashflow6m[$pt['month_key']] = 0;
        }
        $projectIds = $fieldProjects->pluck('id')->all();
        if (! empty($projectIds)) {
            $startMonthStr = $last6[0]['month_key'].'-01';
            $projectTxs = ConstructionTransaction::query()
                ->whereIn('project_id', $projectIds)
                ->whereIn('type', ['income', 'expense'])
                ->whereDate('transaction_date', '>=', $startMonthStr)
                ->get(['transaction_date', 'type', 'amount']);

            foreach ($projectTxs as $tx) {
                $mKey = $tx->transaction_date->format('Y-m');
                if (! array_key_exists($mKey, $projectCashflow6m)) {
                    continue;
                }
                $projectCashflow6m[$mKey] += $tx->type === 'income'
                    ? (int) $tx->amount
                    : -(int) $tx->amount;
            }
        }

        $portfolio = [];
        $cash = [];
        $receivable = [];
        $profit = [];

        foreach ($last6 as $pt) {
            $mKey = $pt['month_key'];
            $meta = [
                'month_key' => $mKey,
                'label' => $pt['label'],
                'short_label' => $pt['short_label'],
            ];
            $portfolio[] = [...$meta, 'value' => (int) ($portfolioBuckets[$mKey] ?? 0)];
            $cash[] = [...$meta, 'value' => (int) $pt['net']];
            $receivable[] = [...$meta, 'value' => (int) ($receivableBuckets[$mKey] ?? 0)];
            $profit[] = [...$meta, 'value' => (int) ($projectCashflow6m[$mKey] ?? $pt['net'])];
        }

        return [
            'portfolio' => $portfolio,
            'cash' => $cash,
            'receivable' => $receivable,
            'profit' => $profit,
        ];
    }

    /**
     * Collect urgent attention alerts (overdue/due-soon payables and overdue client termins).
     *
     * @param  Collection<int, Project>  $accessibleProjects
     * @return list<array{id: string, kind: string, severity: string, title: string, subtitle: string, amount: int, url: string}>
     */
    public function computeAttentionItems(Collection $accessibleProjects, bool $includeCompanyDebts = true): array
    {
        $projectIds = $accessibleProjects->pluck('id')->all();
        $today = Carbon::today();
        $soon = $today->copy()->addDays(7);
        $alerts = [];

        // 1. Overdue or due-soon payables
        $debtsQuery = ConstructionDebt::query()
            ->with('project:id,name,project_code')
            ->where('direction', 'payable')
            ->whereNotNull('due_date')
            ->whereDate('due_date', '<=', $soon->format('Y-m-d'))
            ->orderBy('due_date');

        if ($includeCompanyDebts) {
            $debtsQuery->where(function ($q) use ($projectIds): void {
                $q->whereNull('project_id')->orWhereIn('project_id', $projectIds);
            });
        } else {
            $debtsQuery->whereIn('project_id', $projectIds);
        }

        foreach ($debtsQuery->get() as $debt) {
            $rem = $debt->remainingAmount();
            if ($rem <= 0) {
                continue;
            }
            $daysDiff = (int) $today->diffInDays($debt->due_date, false);
            $isOverdue = $daysDiff < 0;
            $alerts[] = [
                'id' => "debt-{$debt->id}",
                'kind' => 'debt',
                'severity' => $isOverdue ? 'danger' : 'warning',
                'title' => "Hutang {$debt->counterparty_name}",
                'subtitle' => ($debt->project ? $debt->project->resolvedProjectCode().' · ' : 'Kantor · ')
                    .($isOverdue ? 'Lewat '.abs($daysDiff).' hari' : ($daysDiff === 0 ? 'Jatuh tempo hari ini' : "Jatuh tempo {$daysDiff} hari lagi")),
                'amount' => $rem,
                'url' => $debt->project_id
                    ? route('construction.projects.show', ['project' => $debt->project_id, 'tab' => 'debts'])
                    : route('construction.debts.index'),
            ];
        }

        // 2. Overdue client termins
        $terms = ConstructionClientTerm::query()
            ->with(['project:id,name,client_name,project_code', 'payments'])
            ->whereIn('project_id', $projectIds)
            ->whereNotNull('target_date')
            ->whereDate('target_date', '<=', $soon->format('Y-m-d'))
            ->orderBy('target_date')
            ->get();

        foreach ($terms as $term) {
            $rem = $term->remainingAmount();
            if ($rem <= 0) {
                continue;
            }
            $daysDiff = (int) $today->diffInDays($term->target_date, false);
            $isOverdue = $daysDiff < 0;
            $alerts[] = [
                'id' => "term-{$term->id}",
                'kind' => 'termin',
                'severity' => $isOverdue ? 'danger' : 'warning',
                'title' => "{$term->name} — {$term->project->client_name}",
                'subtitle' => $term->project->resolvedProjectCode().' · '
                    .($isOverdue ? 'Target lewat '.abs($daysDiff).' hari' : ($daysDiff === 0 ? 'Target hari ini' : "Target {$daysDiff} hari lagi")),
                'amount' => $rem,
                'url' => route('construction.projects.show', ['project' => $term->project_id, 'tab' => 'payments']),
            ];
        }

        return array_slice($alerts, 0, 8);
    }
}
