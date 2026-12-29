<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->timestamp('construction_notifications_read_at')->nullable()->after('notifications_read_at');
        });

        Schema::table('construction_purchases', function (Blueprint $table): void {
            $table->json('receipt_urls')->nullable()->after('receipt_url');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('construction_notifications_read_at');
        });

        Schema::table('construction_purchases', function (Blueprint $table): void {
            $table->dropColumn('receipt_urls');
        });
    }
};
