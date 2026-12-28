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
        Schema::table('construction_accounts', function (Blueprint $table) {
            $table->string('instrument_type', 32)->default('bank')->after('account_type');
            $table->string('card_color', 32)->nullable()->after('instrument_type');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('construction_accounts', function (Blueprint $table) {
            $table->dropColumn(['instrument_type', 'card_color']);
        });
    }
};
