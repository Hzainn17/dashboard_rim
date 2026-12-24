<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'project_id', 'worker_id', 'role_in_project', 'daily_rate',
    'overtime_hourly_rate', 'joined_at', 'is_active', 'notes',
])]
class ConstructionProjectWorker extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'daily_rate' => 'integer',
            'overtime_hourly_rate' => 'integer',
            'joined_at' => 'date',
            'is_active' => 'boolean',
        ];
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'project_id');
    }

    /**
     * @return BelongsTo<ConstructionWorker, $this>
     */
    public function worker(): BelongsTo
    {
        return $this->belongsTo(ConstructionWorker::class, 'worker_id');
    }
}
