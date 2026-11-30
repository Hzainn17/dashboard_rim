<?php

namespace App\Models;

use App\Services\ClientBriefTemplate;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

#[Fillable(['project_id', 'stage_key', 'token', 'status', 'fields', 'responses', 'sent_at', 'submitted_at'])]
class ProjectClientBrief extends Model
{
    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'fields' => 'array',
            'responses' => 'array',
            'sent_at' => 'datetime',
            'submitted_at' => 'datetime',
        ];
    }

    /**
     * Get or create the brief form for a project & stage (survey, conceptual, development),
     * seeded with the official template matching the project's building type.
     */
    public static function forProject(Project $project, string $stageKey = 'survey'): self
    {
        $validStage = array_key_exists($stageKey, ClientBriefTemplate::stages()) ? $stageKey : 'survey';

        return self::query()->firstOrCreate(
            ['project_id' => $project->id, 'stage_key' => $validStage],
            [
                'token' => Str::random(40),
                'status' => 'draft',
                'fields' => ClientBriefTemplate::forBuildingTypeAndStage($project->resolvedBuildingType(), $validStage),
                'responses' => [],
            ],
        );
    }

    /**
     * Ensure and return all 3 progressive client brief stages for a project in order.
     *
     * @return array<string, self>
     */
    public static function allStagesForProject(Project $project): array
    {
        $result = [];
        foreach (array_keys(ClientBriefTemplate::stages()) as $stageKey) {
            $result[$stageKey] = self::forProject($project, $stageKey);
        }

        return $result;
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }
}
