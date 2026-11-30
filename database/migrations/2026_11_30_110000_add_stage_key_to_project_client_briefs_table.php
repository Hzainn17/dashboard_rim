<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('project_client_briefs', function (Blueprint $table) {
            $table->string('stage_key', 32)->default('survey')->after('project_id');
        });

        // SQLite and MySQL handle dropping a unique index on a foreign key differently:
        // Add a standalone index on project_id first so MySQL foreign key remains satisfied,
        // then drop the old single-column unique index and create the composite unique index.
        Schema::table('project_client_briefs', function (Blueprint $table) {
            $table->index('project_id', 'pcb_project_id_idx');
            $table->dropUnique(['project_id']);
            $table->unique(['project_id', 'stage_key'], 'pcb_project_stage_unique');
        });
    }

    public function down(): void
    {
        Schema::table('project_client_briefs', function (Blueprint $table) {
            $table->dropUnique('pcb_project_stage_unique');
            $table->unique('project_id');
            $table->dropIndex('pcb_project_id_idx');
            $table->dropColumn('stage_key');
        });
    }
};
