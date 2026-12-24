<?php

namespace App\Models;

use Database\Factories\ProjectFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'project_code', 'name', 'client_name', 'client_phone', 'location', 'maps_url', 'category',
    'package_name', 'project_type', 'construction_type', 'building_type', 'package_addons', 'building_area',
    'estimated_budget', 'retention_percent', 'custom_scope_notes',
    'cover_image_url', 'drive_url', 'description', 'status',
    'progress_percent', 'start_date', 'due_date', 'owner_id',
])]
class Project extends Model
{
    /** @use HasFactory<ProjectFactory> */
    use HasFactory, SoftDeletes;

    /**
     * Available project scopes (lingkup proyek).
     *
     * @var array<string, string>
     */
    public const TYPES = [
        'perencanaan' => 'Perencanaan (Desain Saja)',
        'pembangunan' => 'Pembangunan (Fisik Lapangan)',
        'desain_bangun' => 'Desain & Bangun',
    ];

    /**
     * Available building/design categories used to tailor the Client Brief form.
     *
     * @var array<string, string>
     */
    public const BUILDING_TYPES = [
        'rumah_hunian' => 'Rumah Hunian',
        'komersial' => 'Komersial / Bisnis',
        'interior' => 'Interior',
    ];

    /**
     * Resolve the effective building type for this project.
     * Any Interior package automatically maps to 'interior'.
     */
    public function resolvedBuildingType(): string
    {
        $pkg = strtolower((string) ($this->package_name ?? $this->category ?? ''));
        if (str_contains($pkg, 'interior')) {
            return 'interior';
        }

        if ($this->building_type && array_key_exists($this->building_type, self::BUILDING_TYPES)) {
            return $this->building_type;
        }

        return 'rumah_hunian';
    }

    /**
     * Project types belonging strictly to Proyek Perencanaan (excluding Proyek Lapangan / Konstruksi).
     *
     * @var list<string>
     */
    public const PLANNING_TYPES = ['perencanaan'];

    /**
     * Project types that have a physical construction site.
     *
     * @var list<string>
     */
    public const FIELD_TYPES = ['pembangunan', 'desain_bangun'];

    /**
     * Determine whether the project has a running construction site.
     */
    public function hasFieldSite(): bool
    {
        return in_array($this->project_type ?? 'perencanaan', self::FIELD_TYPES, true);
    }

    /**
     * Determine whether the given user is authorized to view this project
     * (Admin, project owner, or assigned team member).
     */
    public function isAccessibleBy(?User $user): bool
    {
        if (! $user) {
            return false;
        }

        if ($user->isAdmin() || $this->owner_id === $user->id) {
            return true;
        }

        return $this->members()->where('users.id', $user->id)->exists();
    }

    /**
     * Separate any raw URL accidentally pasted into location into a clean address + maps_url.
     *
     * @return array{location: string|null, maps_url: string|null}
     */
    public static function normalizeLocationAndMaps(?string $location, ?string $mapsUrl = null): array
    {
        $rawLocation = trim((string) $location);
        $cleanMapsUrl = $mapsUrl ? trim($mapsUrl) : null;

        if ($rawLocation !== '' && preg_match('~(https?://\S+)~i', $rawLocation, $matches)) {
            $extractedUrl = rtrim($matches[1], '.,;)');
            if (! $cleanMapsUrl) {
                $cleanMapsUrl = $extractedUrl;
            }
            $rawLocation = trim((string) preg_replace('~https?://\S+~i', '', $rawLocation));
            $rawLocation = trim($rawLocation, " \t\n\r\0\x0B,-|");
            if ($rawLocation === '') {
                $rawLocation = 'Titik Lokasi Google Maps';
            }
        }

        return [
            'location' => $rawLocation !== '' ? $rawLocation : null,
            'maps_url' => $cleanMapsUrl !== '' ? $cleanMapsUrl : null,
        ];
    }

    /**
     * Resolve clean display location without raw URLs.
     */
    public function cleanLocation(): ?string
    {
        return self::normalizeLocationAndMaps($this->location, $this->maps_url)['location'];
    }

    /**
     * Resolve direct Google Maps URL (explicit link first, otherwise Google Maps search query).
     */
    public function googleMapsUrl(): ?string
    {
        $normalized = self::normalizeLocationAndMaps($this->location, $this->maps_url);
        if ($normalized['maps_url']) {
            return $normalized['maps_url'];
        }

        if ($normalized['location'] && $normalized['location'] !== 'Titik Lokasi Google Maps') {
            return 'https://www.google.com/maps/search/?api=1&query='.rawurlencode($normalized['location']);
        }

        return null;
    }

    /**
     * Resolve embeddable Google Maps iframe URL when a street/area address is available.
     */
    public function embedMapsUrl(): ?string
    {
        $clean = $this->cleanLocation();
        if (! $clean || $clean === 'Titik Lokasi Google Maps') {
            return null;
        }

        return 'https://maps.google.com/maps?q='.rawurlencode($clean).'&t=&z=15&ie=UTF8&iwloc=&output=embed';
    }

    /**
     * Build the Site Visit project options for an employee.
     *
     * Field employees (karyawan lapangan) only see construction projects, while
     * office employees see construction projects first plus planning projects
     * (e.g. for an initial land survey).
     *
     * @return list<array{id: int, name: string, location: string|null, client_name: string|null, project_type: string, group: string}>
     */
    public static function siteVisitOptionsFor(?User $user): array
    {
        $isFieldWorker = $user?->isFieldWorker() ?? false;

        return self::query()
            ->whereIn('status', ['survey', 'planning', 'ongoing', 'review', 'retention'])
            ->when($isFieldWorker, fn ($q) => $q->whereIn('project_type', self::FIELD_TYPES))
            ->orderByRaw("CASE WHEN project_type IN ('pembangunan', 'desain_bangun') THEN 0 ELSE 1 END")
            ->orderBy('name')
            ->get(['id', 'name', 'location', 'maps_url', 'client_name', 'project_type'])
            ->map(fn (Project $p): array => [
                'id' => $p->id,
                'name' => $p->name,
                'location' => $p->cleanLocation(),
                'client_name' => $p->client_name,
                'project_type' => $p->project_type ?? 'perencanaan',
                'group' => $p->hasFieldSite() ? 'lapangan' : 'perencanaan',
            ])
            ->values()
            ->all();
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'start_date' => 'date',
            'due_date' => 'date',
            'progress_percent' => 'integer',
            'package_addons' => 'array',
            'building_area' => 'float',
            'estimated_budget' => 'integer',
            'retention_percent' => 'float',
        ];
    }

    /**
     * Recalculate progress based on the share of tasks marked as done.
     */
    public function recalculateProgress(): void
    {
        if ($this->status === 'done') {
            $this->update(['progress_percent' => 100]);

            return;
        }

        $totalTasks = $this->tasks()->count();
        $doneTasks = $this->tasks()->where('status', 'done')->count();

        $this->update([
            'progress_percent' => $totalTasks > 0 ? (int) round($doneTasks / $totalTasks * 100) : 0,
        ]);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    /**
     * @return BelongsToMany<User, $this>
     */
    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'project_members')
            ->withPivot('role_in_project')
            ->withTimestamps();
    }

    /**
     * @return HasMany<ProjectStage, $this>
     */
    public function stages(): HasMany
    {
        return $this->hasMany(ProjectStage::class)->orderBy('order');
    }

    /**
     * @return HasMany<ProjectTask, $this>
     */
    public function tasks(): HasMany
    {
        return $this->hasMany(ProjectTask::class);
    }

    /**
     * @return HasMany<ProjectUpdate, $this>
     */
    public function updates(): HasMany
    {
        return $this->hasMany(ProjectUpdate::class)->latest();
    }

    /**
     * @return HasOne<ProjectClientBrief, $this>
     */
    public function clientBrief(): HasOne
    {
        return $this->hasOne(ProjectClientBrief::class)->where('stage_key', 'survey');
    }

    /**
     * @return HasMany<ProjectClientBrief, $this>
     */
    public function clientBriefs(): HasMany
    {
        return $this->hasMany(ProjectClientBrief::class);
    }

    /**
     * @return HasOne<ProjectClientEvaluation, $this>
     */
    public function clientEvaluation(): HasOne
    {
        return $this->hasOne(ProjectClientEvaluation::class);
    }

    /**
     * @return HasMany<CalendarEvent, $this>
     */
    public function calendarEvents(): HasMany
    {
        return $this->hasMany(CalendarEvent::class);
    }

    /**
     * @return HasMany<Overtime, $this>
     */
    public function overtimes(): HasMany
    {
        return $this->hasMany(Overtime::class);
    }

    /**
     * @return HasMany<PlanningQuote, $this>
     */
    public function planningQuotes(): HasMany
    {
        return $this->hasMany(PlanningQuote::class)->orderByDesc('client_number');
    }

    public function resolvedProjectCode(): string
    {
        if (is_string($this->project_code) && trim($this->project_code) !== '') {
            return trim($this->project_code);
        }

        return 'PRJ-'.str_pad((string) $this->id, 3, '0', STR_PAD_LEFT);
    }

    /**
     * @return HasMany<ConstructionTransaction, $this>
     */
    public function constructionTransactions(): HasMany
    {
        return $this->hasMany(ConstructionTransaction::class, 'project_id')->orderByDesc('transaction_date')->orderByDesc('id');
    }

    /**
     * @return HasMany<ConstructionClientTerm, $this>
     */
    public function constructionClientTerms(): HasMany
    {
        return $this->hasMany(ConstructionClientTerm::class, 'project_id')->orderBy('sort_order')->orderBy('id');
    }

    /**
     * @return HasMany<ConstructionClientPayment, $this>
     */
    public function constructionClientPayments(): HasMany
    {
        return $this->hasMany(ConstructionClientPayment::class, 'project_id')->orderByDesc('payment_date')->orderByDesc('id');
    }

    /**
     * @return HasMany<ConstructionPurchase, $this>
     */
    public function constructionPurchases(): HasMany
    {
        return $this->hasMany(ConstructionPurchase::class, 'project_id')->orderByDesc('purchase_date')->orderByDesc('id');
    }

    /**
     * @return HasMany<ConstructionDebt, $this>
     */
    public function constructionDebts(): HasMany
    {
        return $this->hasMany(ConstructionDebt::class, 'project_id')->orderByDesc('transaction_date')->orderByDesc('id');
    }

    /**
     * @return HasMany<ConstructionProjectWorker, $this>
     */
    public function constructionProjectWorkers(): HasMany
    {
        return $this->hasMany(ConstructionProjectWorker::class, 'project_id')->orderByDesc('is_active')->orderBy('id');
    }

    /**
     * @return HasMany<ConstructionWorkerAttendance, $this>
     */
    public function constructionWorkerAttendances(): HasMany
    {
        return $this->hasMany(ConstructionWorkerAttendance::class, 'project_id')->orderByDesc('attendance_date')->orderByDesc('id');
    }

    /**
     * @return HasMany<ConstructionWorkerAdvance, $this>
     */
    public function constructionWorkerAdvances(): HasMany
    {
        return $this->hasMany(ConstructionWorkerAdvance::class, 'project_id')->orderByDesc('advance_date')->orderByDesc('id');
    }

    /**
     * @return HasMany<ConstructionWagePayroll, $this>
     */
    public function constructionWagePayrolls(): HasMany
    {
        return $this->hasMany(ConstructionWagePayroll::class, 'project_id')->orderByDesc('payment_date')->orderByDesc('id');
    }

    /**
     * @return HasMany<ConstructionDailyReport, $this>
     */
    public function constructionDailyReports(): HasMany
    {
        return $this->hasMany(ConstructionDailyReport::class, 'project_id')->orderByDesc('report_date')->orderByDesc('id');
    }

    /**
     * @return HasMany<ConstructionSubcontract, $this>
     */
    public function constructionSubcontracts(): HasMany
    {
        return $this->hasMany(ConstructionSubcontract::class, 'project_id')->orderByDesc('start_date')->orderByDesc('id');
    }

    /**
     * @return HasMany<ConstructionSubcontractPayment, $this>
     */
    public function constructionSubcontractPayments(): HasMany
    {
        return $this->hasMany(ConstructionSubcontractPayment::class, 'project_id')->orderByDesc('payment_date')->orderByDesc('id');
    }

    /**
     * @return HasMany<ConstructionEquipmentRental, $this>
     */
    public function constructionEquipmentRentals(): HasMany
    {
        return $this->hasMany(ConstructionEquipmentRental::class, 'project_id')->orderByDesc('start_date')->orderByDesc('id');
    }
}
