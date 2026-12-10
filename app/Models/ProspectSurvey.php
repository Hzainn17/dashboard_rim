<?php

namespace App\Models;

use App\Services\ClientBriefTemplate;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'client_name',
    'client_phone',
    'project_title',
    'location',
    'building_type',
    'survey_date',
    'notes',
    'prospect_status',
    'token',
    'form_status',
    'fields',
    'responses',
    'sent_at',
    'submitted_at',
    'converted_project_id',
    'created_by',
])]
class ProspectSurvey extends Model
{
    /**
     * @var array<string, string>
     */
    public const PROSPECT_STATUSES = [
        'survey' => 'Tahap Survey',
        'follow_up' => 'Follow Up / Penawaran',
        'converted_planning' => 'Deal Perencanaan',
        'converted_field' => 'Deal Pembangunan',
        'cancelled' => 'Tidak Lanjut / Arsip',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'survey_date' => 'date',
            'fields' => 'array',
            'responses' => 'array',
            'sent_at' => 'datetime',
            'submitted_at' => 'datetime',
        ];
    }

    /**
     * Resolve valid building type key.
     */
    public function resolvedBuildingType(): string
    {
        $type = (string) ($this->building_type ?: 'rumah_hunian');

        return array_key_exists($type, Project::BUILDING_TYPES) ? $type : 'rumah_hunian';
    }

    /**
     * Template title matching the building type.
     */
    public function templateTitle(): string
    {
        $labels = ClientBriefTemplate::templateLabels();

        return $labels[$this->resolvedBuildingType()] ?? 'Formulir Survey Prospek';
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function convertedProject(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'converted_project_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
