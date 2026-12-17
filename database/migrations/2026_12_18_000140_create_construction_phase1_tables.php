<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('construction_accounts', function (Blueprint $table) {
            $table->id();
            $table->string('code', 32)->unique();
            $table->string('name');
            $table->string('account_type', 32)->default('bank'); // bank | petty_cash
            $table->string('bank_name')->nullable();
            $table->string('account_number', 64)->nullable();
            $table->string('account_holder')->nullable();
            $table->bigInteger('opening_balance')->default(0);
            $table->foreignId('project_id')->nullable()->constrained('projects')->nullOnDelete();
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('construction_suppliers', function (Blueprint $table) {
            $table->id();
            $table->string('code', 32)->unique();
            $table->string('name');
            $table->string('category', 64)->default('material'); // material | subkon | alat | logistik | lainnya
            $table->string('contact_person')->nullable();
            $table->string('phone', 64)->nullable();
            $table->text('address')->nullable();
            $table->string('bank_name')->nullable();
            $table->string('bank_account', 64)->nullable();
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('construction_materials', function (Blueprint $table) {
            $table->id();
            $table->string('code', 32)->unique();
            $table->string('name');
            $table->string('category', 64)->default('Struktur');
            $table->string('unit', 32)->default('Pcs');
            $table->unsignedBigInteger('default_price')->default(0);
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('construction_transactions', function (Blueprint $table) {
            $table->id();
            $table->string('ref_no', 48)->unique();
            $table->foreignId('account_id')->constrained('construction_accounts')->cascadeOnDelete();
            $table->foreignId('target_account_id')->nullable()->constrained('construction_accounts')->nullOnDelete();
            $table->foreignId('project_id')->nullable()->constrained('projects')->nullOnDelete();
            $table->foreignId('target_project_id')->nullable()->constrained('projects')->nullOnDelete();
            $table->date('transaction_date');
            $table->string('type', 32); // income | expense | transfer | allocation
            $table->string('category', 64)->default('operasional');
            $table->unsignedBigInteger('amount');
            $table->string('description');
            $table->string('receipt_url')->nullable();
            $table->string('source_type', 64)->nullable();
            $table->unsignedBigInteger('source_id')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['project_id', 'transaction_date']);
            $table->index(['account_id', 'transaction_date']);
            $table->index(['source_type', 'source_id']);
        });

        Schema::create('construction_client_terms', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->string('name');
            $table->decimal('percentage', 5, 2)->default(0);
            $table->unsignedBigInteger('amount')->default(0);
            $table->date('target_date')->nullable();
            $table->string('notes')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['project_id', 'sort_order']);
        });

        Schema::create('construction_client_payments', function (Blueprint $table) {
            $table->id();
            $table->string('ref_no', 48)->unique();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('term_id')->constrained('construction_client_terms')->cascadeOnDelete();
            $table->foreignId('account_id')->constrained('construction_accounts')->cascadeOnDelete();
            $table->date('payment_date');
            $table->unsignedBigInteger('amount');
            $table->string('reference_number', 100)->nullable();
            $table->text('notes')->nullable();
            $table->string('proof_url')->nullable();
            $table->foreignId('transaction_id')->nullable()->constrained('construction_transactions')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['project_id', 'payment_date']);
        });

        Schema::create('construction_purchases', function (Blueprint $table) {
            $table->id();
            $table->string('ref_no', 48)->unique();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('supplier_id')->nullable()->constrained('construction_suppliers')->nullOnDelete();
            $table->string('supplier_name');
            $table->foreignId('account_id')->nullable()->constrained('construction_accounts')->nullOnDelete();
            $table->date('purchase_date');
            $table->string('invoice_number', 100)->nullable();
            $table->string('payment_type', 24)->default('cash'); // cash | credit
            $table->date('due_date')->nullable();
            $table->unsignedBigInteger('subtotal')->default(0);
            $table->string('discount_type', 16)->default('fixed'); // fixed | percent
            $table->decimal('discount_value', 12, 2)->default(0);
            $table->unsignedBigInteger('discount_amount')->default(0);
            $table->unsignedBigInteger('total_amount')->default(0);
            $table->text('notes')->nullable();
            $table->string('receipt_url')->nullable();
            $table->foreignId('transaction_id')->nullable()->constrained('construction_transactions')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['project_id', 'purchase_date']);
        });

        Schema::create('construction_purchase_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('purchase_id')->constrained('construction_purchases')->cascadeOnDelete();
            $table->foreignId('material_id')->nullable()->constrained('construction_materials')->nullOnDelete();
            $table->string('material_name');
            $table->string('category', 64)->default('Material');
            $table->decimal('quantity', 12, 2)->default(1);
            $table->string('unit', 32)->default('Pcs');
            $table->unsignedBigInteger('unit_price')->default(0);
            $table->unsignedBigInteger('discount_amount')->default(0);
            $table->unsignedBigInteger('total_price')->default(0);
            $table->timestamps();
        });

        Schema::create('construction_debts', function (Blueprint $table) {
            $table->id();
            $table->string('ref_no', 48)->unique();
            $table->foreignId('project_id')->nullable()->constrained('projects')->nullOnDelete();
            $table->string('direction', 24)->default('payable'); // payable | receivable
            $table->string('category', 32)->default('supplier'); // supplier | subkon | sewa_alat | pinjaman | lainnya
            $table->foreignId('supplier_id')->nullable()->constrained('construction_suppliers')->nullOnDelete();
            $table->string('counterparty_name');
            $table->string('reference_number', 100)->nullable();
            $table->date('transaction_date');
            $table->date('due_date')->nullable();
            $table->unsignedBigInteger('total_amount');
            $table->unsignedBigInteger('paid_amount')->default(0);
            $table->text('notes')->nullable();
            $table->string('source_type', 64)->nullable();
            $table->unsignedBigInteger('source_id')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['project_id', 'direction']);
            $table->index(['due_date', 'direction']);
            $table->index(['source_type', 'source_id']);
        });

        Schema::create('construction_debt_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('debt_id')->constrained('construction_debts')->cascadeOnDelete();
            $table->foreignId('account_id')->constrained('construction_accounts')->cascadeOnDelete();
            $table->date('payment_date');
            $table->unsignedBigInteger('amount');
            $table->string('reference_number', 100)->nullable();
            $table->text('notes')->nullable();
            $table->string('proof_url')->nullable();
            $table->foreignId('transaction_id')->nullable()->constrained('construction_transactions')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('construction_debt_payments');
        Schema::dropIfExists('construction_debts');
        Schema::dropIfExists('construction_purchase_items');
        Schema::dropIfExists('construction_purchases');
        Schema::dropIfExists('construction_client_payments');
        Schema::dropIfExists('construction_client_terms');
        Schema::dropIfExists('construction_transactions');
        Schema::dropIfExists('construction_materials');
        Schema::dropIfExists('construction_suppliers');
        Schema::dropIfExists('construction_accounts');
    }
};
