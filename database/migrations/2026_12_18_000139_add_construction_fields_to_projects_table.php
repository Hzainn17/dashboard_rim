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
        Schema::table('projects', function (Blueprint $table) {
            $table->string('project_code', 32)->nullable()->after('id')->index();
            $table->string('construction_type', 64)->nullable()->after('project_type');
            $table->decimal('retention_percent', 5, 2)->default(0)->after('estimated_budget');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->dropIndex(['project_code']);
            $table->dropColumn(['project_code', 'construction_type', 'retention_percent']);
        });
    }
};
