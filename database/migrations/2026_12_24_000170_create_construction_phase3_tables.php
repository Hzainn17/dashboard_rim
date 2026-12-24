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
        Schema::create('construction_equipments', function (Blueprint $table) {
            $table->id();
            $table->string('code', 32)->unique();
            $table->string('name');
            $table->string('category', 64)->default('Alat Ringan');
            $table->string('unit', 32)->default('Unit');
            $table->string('specification', 255)->nullable();
            $table->string('ownership_type', 24)->default('rental'); // rental | owned
            $table->unsignedBigInteger('default_daily_rate')->default(0);
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('construction_subcontracts', function (Blueprint $table) {
            $table->id();
            $table->string('ref_no', 48)->unique();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('supplier_id')->nullable()->constrained('construction_suppliers')->nullOnDelete();
            $table->string('vendor_name');
            $table->string('contract_type', 32)->default('borongan'); // borongan | volume | lumpsum
            $table->string('scope_title');
            $table->text('scope_notes')->nullable();
            $table->unsignedBigInteger('contract_value')->default(0);
            $table->decimal('retention_percent', 5, 2)->default(0);
            $table->unsignedTinyInteger('progress_percent')->default(0);
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->string('status', 24)->default('active'); // active | completed | cancelled
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['project_id', 'status']);
        });

        Schema::create('construction_subcontract_progresses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subcontract_id')->constrained('construction_subcontracts')->cascadeOnDelete();
            $table->date('progress_date');
            $table->unsignedTinyInteger('progress_percent');
            $table->string('notes', 500)->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['subcontract_id', 'progress_date'], 'csp_sub_date_idx');
        });

        Schema::create('construction_subcontract_terms', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subcontract_id')->constrained('construction_subcontracts')->cascadeOnDelete();
            $table->string('name');
            $table->decimal('percentage', 5, 2)->default(0);
            $table->unsignedBigInteger('amount')->default(0);
            $table->unsignedTinyInteger('required_progress_percent')->default(0);
            $table->date('target_date')->nullable();
            $table->string('notes', 255)->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['subcontract_id', 'sort_order'], 'cst_sub_sort_idx');
        });

        Schema::create('construction_subcontract_payments', function (Blueprint $table) {
            $table->id();
            $table->string('ref_no', 48)->unique();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('subcontract_id')->constrained('construction_subcontracts')->cascadeOnDelete();
            $table->foreignId('term_id')->constrained('construction_subcontract_terms')->cascadeOnDelete();
            $table->foreignId('account_id')->constrained('construction_accounts')->cascadeOnDelete();
            $table->date('payment_date');
            $table->unsignedBigInteger('amount');
            $table->string('reference_number', 100)->nullable();
            $table->string('notes', 500)->nullable();
            $table->string('proof_url')->nullable();
            $table->foreignId('transaction_id')->nullable()->constrained('construction_transactions')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['project_id', 'payment_date'], 'cspay_proj_date_idx');
        });

        Schema::create('construction_equipment_rentals', function (Blueprint $table) {
            $table->id();
            $table->string('ref_no', 48)->unique();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('equipment_id')->nullable()->constrained('construction_equipments')->nullOnDelete();
            $table->string('equipment_name');
            $table->foreignId('supplier_id')->nullable()->constrained('construction_suppliers')->nullOnDelete();
            $table->string('vendor_name');
            $table->foreignId('account_id')->nullable()->constrained('construction_accounts')->nullOnDelete();
            $table->string('rental_unit', 24)->default('day'); // hour | day | week | month
            $table->decimal('quantity', 10, 2)->default(1);
            $table->decimal('duration', 10, 2)->default(1);
            $table->unsignedBigInteger('unit_rate')->default(0);
            $table->unsignedBigInteger('total_cost')->default(0);
            $table->date('start_date');
            $table->date('end_date');
            $table->date('returned_at')->nullable();
            $table->string('payment_type', 24)->default('cash'); // cash | credit
            $table->date('due_date')->nullable();
            $table->string('status', 24)->default('active'); // active | returned | cancelled
            $table->text('notes')->nullable();
            $table->string('receipt_url')->nullable();
            $table->foreignId('transaction_id')->nullable()->constrained('construction_transactions')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['project_id', 'status'], 'cer_proj_status_idx');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('construction_equipment_rentals');
        Schema::dropIfExists('construction_subcontract_payments');
        Schema::dropIfExists('construction_subcontract_terms');
        Schema::dropIfExists('construction_subcontract_progresses');
        Schema::dropIfExists('construction_subcontracts');
        Schema::dropIfExists('construction_equipments');
    }
};
