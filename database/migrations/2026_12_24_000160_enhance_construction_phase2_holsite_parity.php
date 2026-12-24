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
        Schema::table('construction_workers', function (Blueprint $table) {
            $table->string('pay_cycle', 24)->default('daily')->after('overtime_hourly_rate');
            $table->string('employment_type', 32)->default('harian')->after('pay_cycle');
            $table->string('ptkp_status', 16)->nullable()->after('employment_type');
            $table->string('bank_name', 100)->nullable()->after('ptkp_status');
            $table->string('bank_account', 64)->nullable()->after('bank_name');
            $table->string('bank_account_holder', 120)->nullable()->after('bank_account');
        });

        Schema::table('construction_worker_attendances', function (Blueprint $table) {
            $table->unsignedSmallInteger('work_minutes')->default(0)->after('overtime_hours');
            $table->unsignedBigInteger('deduction_amount')->default(0)->after('overtime_wage');
        });

        Schema::table('construction_wage_payrolls', function (Blueprint $table) {
            $table->string('cycle_type', 24)->default('weekly')->after('payment_date');
            $table->unsignedBigInteger('pph21_total')->default(0)->after('gross_total');
            $table->unsignedBigInteger('other_deduction_total')->default(0)->after('pph21_total');
        });

        Schema::table('construction_wage_payroll_items', function (Blueprint $table) {
            $table->unsignedBigInteger('pph21_amount')->default(0)->after('gross_wage');
            $table->unsignedBigInteger('other_deduction')->default(0)->after('pph21_amount');
        });

        Schema::table('construction_daily_reports', function (Blueprint $table) {
            $table->string('status', 24)->default('final')->after('progress_percent');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('construction_daily_reports', function (Blueprint $table) {
            $table->dropColumn('status');
        });

        Schema::table('construction_wage_payroll_items', function (Blueprint $table) {
            $table->dropColumn(['pph21_amount', 'other_deduction']);
        });

        Schema::table('construction_wage_payrolls', function (Blueprint $table) {
            $table->dropColumn(['cycle_type', 'pph21_total', 'other_deduction_total']);
        });

        Schema::table('construction_worker_attendances', function (Blueprint $table) {
            $table->dropColumn(['work_minutes', 'deduction_amount']);
        });

        Schema::table('construction_workers', function (Blueprint $table) {
            $table->dropColumn([
                'pay_cycle',
                'employment_type',
                'ptkp_status',
                'bank_name',
                'bank_account',
                'bank_account_holder',
            ]);
        });
    }
};
