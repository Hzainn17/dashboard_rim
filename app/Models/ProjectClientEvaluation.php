<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class ProjectClientEvaluation extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'project_id',
        'token',
        'status',
        'sent_at',
        'submitted_at',
        'rating_design',
        'rating_communication',
        'rating_timeliness',
        'rating_transparency',
        'rating_overall',
        'recommendation',
        'liked_most',
        'improvement_notes',
        'testimonial_permission',
        'respondent_name',
        'created_by',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'sent_at' => 'datetime',
            'submitted_at' => 'datetime',
            'rating_design' => 'integer',
            'rating_communication' => 'integer',
            'rating_timeliness' => 'integer',
            'rating_transparency' => 'integer',
            'rating_overall' => 'integer',
        ];
    }

    /**
     * Ensure a planning project has an evaluation record with a unique shareable token.
     */
    public static function ensureForProject(Project $project, ?int $createdBy = null): self
    {
        return self::query()->firstOrCreate(
            ['project_id' => $project->id],
            [
                'token' => Str::random(48),
                'status' => 'draft',
                'respondent_name' => $project->client_name,
                'created_by' => $createdBy,
            ],
        );
    }

    /**
     * Calculate average rating across the 5 evaluated aspects.
     */
    public function averageScore(): ?float
    {
        $scores = array_values(array_filter([
            $this->rating_design,
            $this->rating_communication,
            $this->rating_timeliness,
            $this->rating_transparency,
            $this->rating_overall,
        ], fn (?int $v): bool => $v !== null && $v > 0));

        if ($scores === []) {
            return null;
        }

        return round(array_sum($scores) / count($scores), 1);
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
