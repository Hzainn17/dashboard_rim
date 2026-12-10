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
        Schema::create('prospect_surveys', function (Blueprint $table) {
            $table->id();
            $table->string('client_name', 150);
            $table->string('client_phone', 40)->nullable();
            $table->string('project_title', 200);
            $table->string('location', 255)->nullable();
            $table->string('building_type', 40)->default('rumah_hunian');
            $table->date('survey_date')->nullable();
            $table->text('notes')->nullable();
            $table->string('prospect_status', 40)->default('survey');
            $table->string('token', 64)->unique();
            $table->string('form_status', 30)->default('draft');
            $table->json('fields');
            $table->json('responses')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->foreignId('converted_project_id')->nullable()->constrained('projects')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['prospect_status', 'created_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('prospect_surveys');
    }
};
