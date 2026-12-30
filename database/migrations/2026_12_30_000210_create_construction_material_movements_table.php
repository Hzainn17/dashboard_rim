<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('construction_material_movements', function (Blueprint $table): void {
            $table->id();
            $table->string('ref_no', 32)->unique();
            $table->string('movement_type', 24)->index(); // 'opname' | 'transfer'
            $table->date('movement_date')->index();
            $table->foreignId('material_id')->nullable()->constrained('construction_materials')->nullOnDelete();
            $table->string('material_name');
            $table->string('category', 100)->nullable();
            $table->string('unit', 32)->default('pcs');
            $table->foreignId('from_project_id')->nullable()->constrained('projects')->nullOnDelete();
            $table->foreignId('to_project_id')->nullable()->constrained('projects')->nullOnDelete();
            $table->decimal('system_qty', 12, 2)->default(0);
            $table->decimal('actual_qty', 12, 2)->default(0);
            $table->decimal('qty_delta', 12, 2)->default(0);
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('construction_material_movements');
    }
};
