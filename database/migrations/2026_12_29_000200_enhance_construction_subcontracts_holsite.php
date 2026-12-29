<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('construction_subcontracts', function (Blueprint $table): void {
            $table->string('payment_type', 20)->default('termin')->after('contract_type');
            $table->date('payment_schedule_date')->nullable()->after('end_date');
            $table->json('attachments')->nullable()->after('status');
        });

        Schema::table('construction_subcontract_payments', function (Blueprint $table): void {
            $table->json('proof_urls')->nullable()->after('proof_url');
        });
    }

    public function down(): void
    {
        Schema::table('construction_subcontracts', function (Blueprint $table): void {
            $table->dropColumn(['payment_type', 'payment_schedule_date', 'attachments']);
        });

        Schema::table('construction_subcontract_payments', function (Blueprint $table): void {
            $table->dropColumn('proof_urls');
        });
    }
};
