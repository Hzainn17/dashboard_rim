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
        Schema::create('construction_workers', function (Blueprint $table) {
            $table->id();
            $table->string('code', 32)->unique();
            $table->string('name');
            $table->string('role_type', 32)->default('tukang'); // mandor | tukang | kenek | operator | lainnya
            $table->string('specialty', 100)->nullable();
            $table->string('phone', 64)->nullable();
            $table->string('id_number', 64)->nullable();
            $table->text('address')->nullable();
            $table->unsignedBigInteger('daily_rate')->default(0);
            $table->unsignedBigInteger('overtime_hourly_rate')->default(0);
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('construction_project_workers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('worker_id')->constrained('construction_workers')->cascadeOnDelete();
            $table->string('role_in_project', 64)->nullable();
            $table->unsignedBigInteger('daily_rate')->default(0);
            $table->unsignedBigInteger('overtime_hourly_rate')->default(0);
            $table->date('joined_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->string('notes', 255)->nullable();
            $table->timestamps();

            $table->unique(['project_id', 'worker_id']);
            $table->index(['project_id', 'is_active']);
        });

        Schema::create('construction_worker_attendances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('worker_id')->constrained('construction_workers')->cascadeOnDelete();
            $table->date('attendance_date');
            $table->string('status', 24)->default('present'); // present | half_day | absent | permit
            $table->string('clock_in', 10)->nullable();
            $table->string('clock_out', 10)->nullable();
            $table->decimal('day_fraction', 4, 2)->default(1);
            $table->decimal('overtime_hours', 5, 2)->default(0);
            $table->unsignedBigInteger('daily_rate_snapshot')->default(0);
            $table->unsignedBigInteger('overtime_rate_snapshot')->default(0);
            $table->unsignedBigInteger('base_wage')->default(0);
            $table->unsignedBigInteger('overtime_wage')->default(0);
            $table->unsignedBigInteger('total_wage')->default(0);
            $table->string('notes', 255)->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['project_id', 'worker_id', 'attendance_date'], 'cwa_proj_worker_date_unique');
            $table->index(['project_id', 'attendance_date']);
        });

        Schema::create('construction_worker_advances', function (Blueprint $table) {
            $table->id();
            $table->string('ref_no', 48)->unique();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('worker_id')->constrained('construction_workers')->cascadeOnDelete();
            $table->foreignId('account_id')->constrained('construction_accounts')->cascadeOnDelete();
            $table->date('advance_date');
            $table->unsignedBigInteger('amount');
            $table->unsignedBigInteger('repaid_amount')->default(0);
            $table->string('notes', 500)->nullable();
            $table->foreignId('transaction_id')->nullable()->constrained('construction_transactions')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['project_id', 'worker_id']);
        });

        Schema::create('construction_wage_payrolls', function (Blueprint $table) {
            $table->id();
            $table->string('ref_no', 48)->unique();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->date('period_start');
            $table->date('period_end');
            $table->date('payment_date');
            $table->foreignId('account_id')->constrained('construction_accounts')->cascadeOnDelete();
            $table->unsignedBigInteger('gross_total')->default(0);
            $table->unsignedBigInteger('kasbon_deduction_total')->default(0);
            $table->unsignedBigInteger('net_paid_total')->default(0);
            $table->text('notes')->nullable();
            $table->foreignId('transaction_id')->nullable()->constrained('construction_transactions')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['project_id', 'payment_date']);
        });

        Schema::create('construction_wage_payroll_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payroll_id')->constrained('construction_wage_payrolls')->cascadeOnDelete();
            $table->foreignId('worker_id')->constrained('construction_workers')->cascadeOnDelete();
            $table->string('worker_name');
            $table->string('role_label', 64)->nullable();
            $table->decimal('days_worked', 5, 2)->default(0);
            $table->decimal('overtime_hours', 5, 2)->default(0);
            $table->unsignedBigInteger('base_wage')->default(0);
            $table->unsignedBigInteger('overtime_wage')->default(0);
            $table->unsignedBigInteger('bonus_amount')->default(0);
            $table->unsignedBigInteger('gross_wage')->default(0);
            $table->unsignedBigInteger('kasbon_deduction')->default(0);
            $table->unsignedBigInteger('net_wage')->default(0);
            $table->string('notes', 255)->nullable();
            $table->timestamps();
        });

        Schema::create('construction_advance_deductions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('advance_id')->constrained('construction_worker_advances')->cascadeOnDelete();
            $table->foreignId('payroll_item_id')->constrained('construction_wage_payroll_items')->cascadeOnDelete();
            $table->unsignedBigInteger('amount');
            $table->timestamps();
        });

        Schema::create('construction_daily_reports', function (Blueprint $table) {
            $table->id();
            $table->string('ref_no', 48)->unique();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->date('report_date');
            $table->string('weather_morning', 32)->default('cerah');
            $table->string('weather_afternoon', 32)->default('cerah');
            $table->unsignedTinyInteger('progress_percent')->nullable();
            $table->text('work_summary');
            $table->json('work_items')->nullable();
            $table->text('issues')->nullable();
            $table->text('tomorrow_plan')->nullable();
            $table->json('photos')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['project_id', 'report_date'], 'cdr_proj_date_unique');
            $table->index(['project_id', 'report_date']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('construction_daily_reports');
        Schema::dropIfExists('construction_advance_deductions');
        Schema::dropIfExists('construction_wage_payroll_items');
        Schema::dropIfExists('construction_wage_payrolls');
        Schema::dropIfExists('construction_worker_advances');
        Schema::dropIfExists('construction_worker_attendances');
        Schema::dropIfExists('construction_project_workers');
        Schema::dropIfExists('construction_workers');
    }
};
