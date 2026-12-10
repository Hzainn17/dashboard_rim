<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $removedKeys = ['material_favorit', 'material_dihindari'];

        foreach (['project_client_briefs', 'prospect_surveys'] as $table) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            DB::table($table)
                ->select(['id', 'fields'])
                ->orderBy('id')
                ->chunkById(100, function ($rows) use ($table, $removedKeys): void {
                    foreach ($rows as $row) {
                        $fields = json_decode((string) $row->fields, true);
                        if (! is_array($fields)) {
                            continue;
                        }

                        $filtered = array_values(array_filter(
                            $fields,
                            fn ($field): bool => ! (is_array($field) && in_array($field['key'] ?? null, $removedKeys, true))
                        ));

                        if (count($filtered) !== count($fields)) {
                            DB::table($table)
                                ->where('id', $row->id)
                                ->update(['fields' => json_encode($filtered, JSON_UNESCAPED_UNICODE)]);
                        }
                    }
                });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Non-destructive cleanup of deprecated template fields.
    }
};
