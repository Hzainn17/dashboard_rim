<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'ref_no', 'project_id', 'report_date', 'weather_morning', 'weather_afternoon',
    'progress_percent', 'status', 'work_summary', 'work_items', 'issues', 'tomorrow_plan',
    'photos', 'created_by',
])]
class ConstructionDailyReport extends Model
{
    /**
     * Standardized weather options for daily site reports (LHP).
     *
     * @var array<string, string>
     */
    public const WEATHERS = [
        'cerah' => 'Cerah',
        'berawan' => 'Berawan',
        'hujan_ringan' => 'Hujan Ringan',
        'hujan_deras' => 'Hujan Deras',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'report_date' => 'date',
            'progress_percent' => 'integer',
            'work_items' => 'array',
            'photos' => 'array',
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
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
