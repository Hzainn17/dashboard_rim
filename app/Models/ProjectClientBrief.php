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
     * Attach any studio-wide default reference images saved in OfficeSetting onto matching fields.
     *
     * @param  array<int, array<string, mixed>>  $fields
     * @return array<int, array<string, mixed>>
     */
    public static function applyGlobalReferencesToFields(array $fields, string $stageKey): array
    {
        $setting = OfficeSetting::current();
        $defaults = $setting->getBriefDefaultReferences($stageKey);
        $optionDefaults = $setting->getBriefDefaultOptionImages($stageKey);

        if (empty($defaults) && empty($optionDefaults)) {
            return $fields;
        }

        return collect($fields)->map(function (array $field) use ($defaults, $optionDefaults): array {
            $key = (string) ($field['key'] ?? '');
            if ($key !== '' && empty($field['reference_images']) && ! empty($defaults[$key]) && is_array($defaults[$key])) {
                $field['reference_images'] = array_values($defaults[$key]);
            }
            if ($key !== '' && empty($field['option_images']) && ! empty($optionDefaults[$key]) && is_array($optionDefaults[$key])) {
                $field['option_images'] = $optionDefaults[$key];
            }

            return $field;
        })->values()->all();
    }

    /**
     * Get or create the brief form for a project & stage (survey, development),
     * seeded with the official template matching the project's building type
     * and any studio-wide default reference images.
     */
    public static function forProject(Project $project, string $stageKey = 'survey'): self
    {
        $validStage = array_key_exists($stageKey, ClientBriefTemplate::stages()) ? $stageKey : 'survey';
        $defaultFields = self::applyGlobalReferencesToFields(
            ClientBriefTemplate::forBuildingTypeAndStage($project->resolvedBuildingType(), $validStage),
            $validStage,
        );

        return self::query()->firstOrCreate(
            ['project_id' => $project->id, 'stage_key' => $validStage],
            [
                'token' => Str::random(40),
                'status' => 'draft',
                'fields' => $defaultFields,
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
