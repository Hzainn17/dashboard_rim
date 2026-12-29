<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('construction_project_material_imports', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('material_id')->nullable()->constrained('construction_materials')->nullOnDelete();
            $table->string('code', 40)->default('CUSTOM');
            $table->string('name', 255);
            $table->string('category', 120)->default('Lainnya');
            $table->string('unit', 40)->default('Pcs');
            $table->decimal('quantity', 12, 2)->default(0);
            $table->unsignedBigInteger('avg_unit_price')->default(0);
            $table->unsignedBigInteger('total_value')->default(0);
            $table->date('purchase_date')->nullable();
            $table->string('source', 40)->default('holsite_csv');
            $table->timestamps();

            $table->index(['project_id', 'source']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('construction_project_material_imports');
    }
};
