<?php

use App\Console\Commands\RecalculateAttendanceShortages;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (! Schema::hasTable('attendances')) {
            return;
        }

        RecalculateAttendanceShortages::recalculate();
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Data correction migration; no schema changes to roll back.
    }
};
