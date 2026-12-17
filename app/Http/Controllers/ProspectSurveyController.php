<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\OfficeSetting;
use App\Models\Project;
use App\Models\ProjectClientBrief;
use App\Models\ProspectSurvey;
use App\Services\ClientBriefTemplate;
use App\Services\ProjectPackageService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ProspectSurveyController extends Controller
{
    /**
     * Authorize access: Super Admin, Admin, or Admin Project / Admin Perencanaan only.
     */
    private function authorizeAccess(Request $request): void
    {
        if (! $request->user()?->canManagePlanningDocuments()) {
            abort(403, 'Menu Survey Prospek hanya dapat diakses oleh Super Admin dan Admin Project.');
        }
    }

    /**
     * List all pre-deal prospect surveys (/prospect-surveys).
     */
    public function index(Request $request): Response
    {
        $this->authorizeAccess($request);

        $search = trim((string) $request->query('search', ''));
        $statusFilter = trim((string) $request->query('status', 'all'));

        $all = ProspectSurvey::query()
            ->with(['convertedProject:id,name,project_type', 'creator:id,name'])
            ->orderByRaw("CASE WHEN prospect_status = 'survey' THEN 0 WHEN prospect_status = 'follow_up' THEN 1 WHEN prospect_status IN ('converted_planning', 'converted_field') THEN 2 ELSE 3 END")
            ->orderByDesc('created_at')
            ->get();

        $summary = [
            'total' => $all->count(),
            'active_survey' => $all->where('prospect_status', 'survey')->count(),
            'follow_up' => $all->where('prospect_status', 'follow_up')->count(),
            'converted' => $all->whereIn('prospect_status', ['converted_planning', 'converted_field'])->count(),
            'submitted_forms' => $all->where('form_status', 'submitted')->count(),
        ];

        $items = $all
            ->filter(function (ProspectSurvey $s) use ($search, $statusFilter): bool {
                if ($statusFilter !== '' && $statusFilter !== 'all') {
                    if ($statusFilter === 'converted') {
                        if (! in_array($s->prospect_status, ['converted_planning', 'converted_field'], true)) {
                            return false;
                        }
                    } elseif ($s->prospect_status !== $statusFilter) {
                        return false;
                    }
                }

                if ($search !== '') {
                    $needle = mb_strtolower($search);
                    $haystack = mb_strtolower("{$s->client_name} {$s->project_title} {$s->location} {$s->client_phone}");

                    return str_contains($haystack, $needle);
                }

                return true;
            })
            ->map(fn (ProspectSurvey $s): array => $this->serializeListItem($s))
            ->values();

        return Inertia::render('ProspectSurveys/Index', [
            'surveys' => $items,
            'summary' => $summary,
            'filters' => [
                'search' => $search,
                'status' => $statusFilter,
            ],
        ]);
    }

    /**
     * Create a new pre-deal prospect survey without creating a Project or Quotation first.
     */
    public function store(Request $request): RedirectResponse
    {
        $this->authorizeAccess($request);

        $validated = $request->validate([
            'client_name' => ['required', 'string', 'max:150'],
            'client_phone' => ['nullable', 'string', 'max:40'],
            'project_title' => ['required', 'string', 'max:200'],
            'location' => ['nullable', 'string', 'max:255'],
            'building_type' => ['required', Rule::in(array_keys(Project::BUILDING_TYPES))],
            'survey_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $buildingType = $validated['building_type'];

        $survey = ProspectSurvey::query()->create([
            'client_name' => trim($validated['client_name']),
            'client_phone' => trim((string) ($validated['client_phone'] ?? '')) ?: null,
            'project_title' => trim($validated['project_title']),
            'location' => trim((string) ($validated['location'] ?? '')) ?: null,
            'building_type' => $buildingType,
            'survey_date' => $validated['survey_date'] ?? null,
            'notes' => trim((string) ($validated['notes'] ?? '')) ?: null,
            'prospect_status' => 'survey',
            'token' => Str::random(40),
            'form_status' => 'draft',
            'fields' => ProjectClientBrief::applyGlobalReferencesToFields(
                ClientBriefTemplate::forBuildingTypeAndStage($buildingType, 'survey'),
                'survey',
            ),
            'responses' => [],
            'created_by' => $request->user()->id,
        ]);

        ActivityLog::record(
            action: 'prospect_survey.created',
            description: "{$request->user()->name} membuat Form Survey Prospek untuk {$survey->client_name} ({$survey->project_title})",
            user: $request->user(),
        );

        return redirect()
            ->route('prospect-surveys.show', $survey)
            ->with('success', "Form Survey Prospek untuk {$survey->client_name} siap dibagikan ke klien atau dicetak.");
    }

    /**
     * Show detail, answers, manual editor, PDF downloads, and 1-click conversion actions.
     */
    public function show(Request $request, ProspectSurvey $survey): Response
    {
        $this->authorizeAccess($request);
        $survey->load(['convertedProject:id,name,project_type', 'creator:id,name']);

        return Inertia::render('ProspectSurveys/Show', [
            'survey' => [
                ...$this->serializeListItem($survey),
                'notes' => $survey->notes,
                'fields' => $survey->fields ?? [],
                'responses' => (object) ($survey->responses ?? []),
                'compass_options' => ClientBriefTemplate::compassOptions(),
                'print_url' => route('prospect-surveys.print', $survey),
                'quote_prefill_url' => route('planning-documents.index', [
                    'create' => 1,
                    'client_name' => $survey->client_name,
                    'client_phone' => $survey->client_phone,
                    'project_title' => $survey->project_title,
                ]),
            ],
        ]);
    }

    /**
     * Update prospect metadata or status (e.g. survey -> follow_up / cancelled).
     */
    public function update(Request $request, ProspectSurvey $survey): RedirectResponse
    {
        $this->authorizeAccess($request);

        $validated = $request->validate([
            'client_name' => ['required', 'string', 'max:150'],
            'client_phone' => ['nullable', 'string', 'max:40'],
            'project_title' => ['required', 'string', 'max:200'],
            'location' => ['nullable', 'string', 'max:255'],
            'survey_date' => ['nullable', 'date'],
            'prospect_status' => ['required', Rule::in(array_keys(ProspectSurvey::PROSPECT_STATUSES))],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $survey->update([
            'client_name' => trim($validated['client_name']),
            'client_phone' => trim((string) ($validated['client_phone'] ?? '')) ?: null,
            'project_title' => trim($validated['project_title']),
            'location' => trim((string) ($validated['location'] ?? '')) ?: null,
            'survey_date' => $validated['survey_date'] ?? null,
            'prospect_status' => $validated['prospect_status'],
            'notes' => trim((string) ($validated['notes'] ?? '')) ?: null,
        ]);

        return redirect()->back()->with('success', 'Data prospek survey berhasil diperbarui.');
    }

    /**
     * Mark prospect survey form as sent to client.
     */
    public function markSent(Request $request, ProspectSurvey $survey): RedirectResponse
    {
        $this->authorizeAccess($request);

        $survey->update([
            'form_status' => $survey->form_status === 'submitted' ? 'submitted' : 'sent',
            'sent_at' => now(),
        ]);

        return redirect()->back()->with('success', 'Form survey ditandai sudah dikirim ke calon klien.');
    }

    /**
     * Unlock a submitted prospect survey so the client can edit & resubmit using the same link.
     */
    public function unlock(Request $request, ProspectSurvey $survey): RedirectResponse
    {
        $this->authorizeAccess($request);

        $survey->update([
            'form_status' => 'sent',
            'submitted_at' => null,
            'sent_at' => $survey->sent_at ?? now(),
        ]);

        ActivityLog::record(
            action: 'prospect_survey.unlocked',
            description: "{$request->user()->name} membuka kunci Form Survey Prospek {$survey->client_name}",
            user: $request->user(),
        );

        return redirect()->back()->with('success', 'Kunci form survey berhasil dibuka. Data lama tetap tersimpan — klien bisa langsung edit pakai link yang sama.');
    }

    /**
     * Rotate public token for a prospect survey.
     */
    public function regenerate(Request $request, ProspectSurvey $survey): RedirectResponse
    {
        $this->authorizeAccess($request);

        $survey->update(['token' => Str::random(40)]);

        return redirect()->back()->with('success', 'Link form survey baru berhasil dibuat. Link lama tidak berlaku lagi.');
    }

    /**
     * Switch building type template (Rumah Hunian / Komersial / Interior).
     */
    public function applyTemplate(Request $request, ProspectSurvey $survey): RedirectResponse
    {
        $this->authorizeAccess($request);

        $validated = $request->validate([
            'building_type' => ['required', Rule::in(array_keys(Project::BUILDING_TYPES))],
        ]);

        $templateType = $validated['building_type'];
        $survey->update([
            'building_type' => $templateType,
            'fields' => ProjectClientBrief::applyGlobalReferencesToFields(
                ClientBriefTemplate::forBuildingTypeAndStage($templateType, 'survey'),
                'survey',
            ),
        ]);

        $label = Project::BUILDING_TYPES[$templateType] ?? $templateType;

        return redirect()->back()->with('success', "Template form survey diganti ke {$label}.");
    }

    /**
     * Admin manual input / update of survey interview responses & photos.
     */
    public function updateResponses(Request $request, ProspectSurvey $survey): RedirectResponse
    {
        $this->authorizeAccess($request);

        $this->saveSurveyResponses($request, $survey, false);

        return redirect()->back()->with('success', 'Data jawaban survey prospek berhasil disimpan.');
    }

    /**
     * Download studio-branded A4 PDF (blanko survey or filled survey results).
     */
    public function print(Request $request, ProspectSurvey $survey): HttpResponse
    {
        $this->authorizeAccess($request);

        $office = OfficeSetting::current();
        $buildingType = $survey->resolvedBuildingType();
        $hasResponses = ! empty(array_filter((array) ($survey->responses ?? []), fn ($v) => $v !== null && $v !== '' && $v !== []));
        $mode = $request->query('mode', $hasResponses ? 'filled' : 'blank');
        if (! in_array($mode, ['blank', 'filled'], true)) {
            $mode = 'blank';
        }

        $sections = [];
        foreach (($survey->fields ?? []) as $field) {
            $sec = $field['section'] ?? 'Umum';
            $sections[$sec][] = $field;
        }

        $logoRel = $office->company_logo_url ?: '/rim-projects-logo.png';
        $logoPath = public_path(ltrim($logoRel, '/'));
        $logoDataUri = is_file($logoPath)
            ? 'data:'.(mime_content_type($logoPath) ?: 'image/png').';base64,'.base64_encode((string) file_get_contents($logoPath))
            : null;

        $virtualProject = (object) [
            'name' => $survey->project_title,
            'client_name' => $survey->client_name,
            'package_name' => 'Survey Prospek (Pra-Deal)',
            'category' => 'Pra-Deal',
        ];

        $slugName = Str::slug($survey->client_name.'-'.$survey->project_title) ?: 'survey-prospek';
        $modeLabel = $mode === 'blank' ? 'blanko-survey' : 'hasil-survey';

        return Pdf::loadView('projects.brief-pdf', [
            'project' => $virtualProject,
            'brief' => $survey,
            'office' => $office,
            'buildingType' => $buildingType,
            'templateTitle' => $survey->templateTitle(),
            'sections' => $sections,
            'responses' => $mode === 'filled' ? ($survey->responses ?? []) : [],
            'mode' => $mode,
            'hasResponses' => $hasResponses,
            'isInterior' => $buildingType === 'interior',
            'logoDataUri' => $logoDataUri,
        ])
            ->setPaper('a4', 'portrait')
            ->download("Form-Survey-{$slugName}-{$modeLabel}.pdf");
    }

    /**
     * 1-click convert prospect survey into a Planning Project (/projects) and migrate all answers & photos into Stage 1 brief.
     */
    public function convertToPlanning(Request $request, ProspectSurvey $survey): RedirectResponse
    {
        $this->authorizeAccess($request);

        if ($survey->converted_project_id) {
            $existing = $survey->convertedProject;
            if ($existing) {
                return redirect()->route(
                    $existing->project_type === 'pembangunan' ? 'projects.field.show' : 'projects.show',
                    $existing->id
                );
            }
        }

        $user = $request->user();
        $buildingType = $survey->resolvedBuildingType();

        $project = DB::transaction(function () use ($survey, $user, $buildingType): Project {
            $packageName = 'Paket 2';
            $project = Project::query()->create([
                'name' => "{$survey->project_title} - {$survey->client_name}",
                'client_name' => $survey->client_name,
                'client_phone' => $survey->client_phone,
                'location' => $survey->location ?: $survey->project_title,
                'category' => $packageName,
                'package_name' => $packageName,
                'project_type' => 'perencanaan',
                'building_type' => $buildingType,
                'status' => 'planning',
                'start_date' => now()->format('Y-m-d'),
                'owner_id' => $user->id,
                'description' => $survey->notes,
            ]);

            $pkgDef = collect(ProjectPackageService::packages())->firstWhere('id', $packageName);
            $stageNames = $pkgDef['default_stages'] ?? ['Tahap Konseptual V1', 'Tahap Konseptual V2', 'Tahap Pengembangan V1', 'Tahap Pengembangan V2'];
            $stages = ProjectPackageService::buildStagesWithTimeline(Carbon::today(), $stageNames);

            foreach ($stages as $st) {
                $project->stages()->create($st);
            }

            if (! empty($stages)) {
                $lastStage = end($stages);
                $project->update(['due_date' => $lastStage['client_response_date']]);
            }

            $this->copySurveyToProjectBrief($survey, $project);

            $survey->update([
                'prospect_status' => 'converted_planning',
                'converted_project_id' => $project->id,
            ]);

            return $project;
        });

        ActivityLog::record(
            action: 'project.created',
            description: "{$user->name} mengonversi Survey Prospek {$survey->client_name} menjadi Proyek Perencanaan '{$project->name}'",
            reference: $project,
            user: $user,
        );

        return redirect()
            ->route('projects.show', $project->id)
            ->with('success', 'Survey prospek berhasil dijadikan Proyek Perencanaan! Seluruh jawaban & foto survey otomatis masuk ke Tahap 1 Data Klien.');
    }

    /**
     * 1-click convert prospect survey into a Field / Construction Project (/field-projects).
     */
    public function convertToField(Request $request, ProspectSurvey $survey): RedirectResponse
    {
        $this->authorizeAccess($request);

        if ($survey->converted_project_id) {
            $existing = $survey->convertedProject;
            if ($existing) {
                return redirect()->route(
                    $existing->project_type === 'pembangunan' ? 'projects.field.show' : 'projects.show',
                    $existing->id
                );
            }
        }

        $user = $request->user();
        $buildingType = $survey->resolvedBuildingType();

        $project = DB::transaction(function () use ($survey, $user, $buildingType): Project {
            $project = Project::query()->create([
                'name' => "{$survey->project_title} - {$survey->client_name}",
                'client_name' => $survey->client_name,
                'client_phone' => $survey->client_phone,
                'location' => $survey->location ?: $survey->project_title,
                'category' => 'Konstruksi',
                'package_name' => 'Pembangunan',
                'project_type' => 'pembangunan',
                'building_type' => $buildingType,
                'status' => 'ongoing',
                'start_date' => now()->format('Y-m-d'),
                'owner_id' => $user->id,
                'description' => $survey->notes,
            ]);

            $this->copySurveyToProjectBrief($survey, $project);

            $survey->update([
                'prospect_status' => 'converted_field',
                'converted_project_id' => $project->id,
            ]);

            return $project;
        });

        ActivityLog::record(
            action: 'project.created',
            description: "{$user->name} mengonversi Survey Prospek {$survey->client_name} menjadi Proyek Lapangan '{$project->name}'",
            reference: $project,
            user: $user,
        );

        return redirect()
            ->route('projects.field.show', $project->id)
            ->with('success', "Survey prospek berhasil dijadikan Proyek Lapangan '{$project->name}'.");
    }

    /**
     * Delete a prospect survey and its uploaded files.
     */
    public function destroy(Request $request, ProspectSurvey $survey): RedirectResponse
    {
        $this->authorizeAccess($request);

        $name = $survey->client_name;
        $uploadDir = storage_path("app/private/prospect-surveys/{$survey->id}");
        if (is_dir($uploadDir)) {
            File::deleteDirectory($uploadDir);
        }
        $survey->delete();

        return redirect()
            ->route('prospect-surveys.index')
            ->with('success', "Data Survey Prospek {$name} telah dihapus.");
    }

    /**
     * Public client-facing survey form (/survey-prospek/{token}).
     */
    public function showPublic(string $token): Response
    {
        $survey = ProspectSurvey::query()->where('token', $token)->firstOrFail();
        $office = OfficeSetting::current();

        return Inertia::render('ClientBrief/Form', [
            'token' => $survey->token,
            'submitUrl' => route('prospect-surveys.public.submit', $survey->token),
            'project' => [
                'name' => $survey->project_title,
                'client_name' => $survey->client_name,
                'package_name' => 'Survey Awal',
                'building_type' => $survey->resolvedBuildingType(),
                'template_title' => $survey->templateTitle(),
            ],
            'studioInfo' => [
                'name' => $office->office_name ?: config('app.name'),
                'logo_url' => $office->company_logo_url ?: '/rim-projects-logo.png',
            ],
            'fields' => $survey->fields ?? [],
            'responses' => (object) ($survey->responses ?? []),
            'compassOptions' => ClientBriefTemplate::compassOptions(),
            'submittedAt' => $survey->submitted_at?->translatedFormat('d F Y, H:i'),
        ]);
    }

    /**
     * Public client-facing submission (/survey-prospek/{token}).
     */
    public function submitPublic(Request $request, string $token): RedirectResponse
    {
        $survey = ProspectSurvey::query()->where('token', $token)->firstOrFail();

        if ($survey->form_status === 'submitted' && $survey->submitted_at !== null) {
            abort(403, 'Formulir survey ini sudah dikirim dan dikunci. Silakan hubungi tim RIM Projects jika memerlukan perubahan.');
        }

        $this->saveSurveyResponses($request, $survey, true);

        ActivityLog::record(
            action: 'prospect_survey.submitted',
            description: "Calon klien {$survey->client_name} mengirimkan Form Survey Prospek ({$survey->project_title})",
        );

        return redirect()->back()->with('success', 'Terima kasih! Data survey awal Anda berhasil dikirim ke tim RIM Projects.');
    }

    /**
     * Serve an uploaded prospect-survey file from private storage with safe headers.
     */
    public function servePublicFile(string $token, string $filename): BinaryFileResponse
    {
        if (! preg_match('/^[a-zA-Z0-9._-]+$/', $filename) || str_contains($filename, '..')) {
            abort(404);
        }

        $survey = ProspectSurvey::query()->where('token', $token)->firstOrFail();
        $baseDir = realpath(storage_path("app/private/prospect-surveys/{$survey->id}"));
        $fullPath = $baseDir ? realpath($baseDir.DIRECTORY_SEPARATOR.$filename) : false;

        if (! $baseDir || ! $fullPath || ! str_starts_with($fullPath, $baseDir.DIRECTORY_SEPARATOR) || ! is_file($fullPath)) {
            abort(404);
        }

        $ext = strtolower(pathinfo($fullPath, PATHINFO_EXTENSION));
        $headers = [
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=86400, immutable',
        ];

        if ($ext === 'pdf') {
            return response()->download($fullPath, $filename, $headers);
        }

        return response()->file($fullPath, $headers);
    }

    /**
     * Copy all survey fields, responses, and private files into Stage 1 ProjectClientBrief on conversion.
     */
    private function copySurveyToProjectBrief(ProspectSurvey $survey, Project $project): void
    {
        $brief = ProjectClientBrief::forProject($project, 'survey');
        $responses = $survey->responses ?? [];

        $sourceDir = storage_path("app/private/prospect-surveys/{$survey->id}");
        $targetDir = storage_path("app/private/client-briefs/{$brief->id}");

        if (is_dir($sourceDir)) {
            File::ensureDirectoryExists($targetDir);
            foreach (File::files($sourceDir) as $file) {
                File::copy($file->getPathname(), $targetDir.DIRECTORY_SEPARATOR.$file->getFilename());
            }
        }

        $oldPrefix = "/survey-prospek/{$survey->token}/files/";
        $newPrefix = "/brief/{$brief->token}/files/";

        foreach ($responses as $key => $value) {
            if (! is_array($value)) {
                continue;
            }
            $responses[$key] = collect($value)->map(function ($item) use ($oldPrefix, $newPrefix) {
                if (is_array($item) && isset($item['url']) && is_string($item['url'])) {
                    $item['url'] = str_replace($oldPrefix, $newPrefix, $item['url']);
                }

                return $item;
            })->all();
        }

        $brief->update([
            'fields' => $survey->fields ?? $brief->fields,
            'responses' => $responses,
            'status' => $survey->form_status,
            'sent_at' => $survey->sent_at,
            'submitted_at' => $survey->submitted_at,
        ]);
    }

    /**
     * Validate and save responses + WebP-optimized file uploads.
     */
    private function saveSurveyResponses(Request $request, ProspectSurvey $survey, bool $strictRequired): void
    {
        $fields = collect($survey->fields ?? []);
        $previous = $survey->responses ?? [];

        $rules = [];
        foreach ($fields as $field) {
            $key = $field['key'];
            $required = $strictRequired && (bool) ($field['required'] ?? false);
            $base = "answers.{$key}";

            switch ($field['type']) {
                case 'files':
                    $hasExisting = ! empty($request->input("existing.{$key}"))
                        || ! empty($request->input("selected_refs.{$key}"))
                        || ! empty($previous[$key]);
                    $rules["files.{$key}"] = [($required && ! $hasExisting) ? 'required' : 'nullable', 'array', 'max:10'];
                    $rules["files.{$key}.*"] = ['file', 'mimes:jpg,jpeg,png,webp,heic,pdf', 'max:10240'];
                    $rules["existing.{$key}"] = ['nullable', 'array'];
                    $rules["existing.{$key}.*"] = ['string', 'max:500'];
                    $rules["selected_refs.{$key}"] = ['nullable', 'array', 'max:12'];
                    $rules["selected_refs.{$key}.*"] = ['string', 'max:500'];
                    break;
                case 'maps':
                    $rules["{$base}.url"] = [$required ? 'required_without:'.$base.'.lat' : 'nullable', 'nullable', 'url:http,https', 'max:1000'];
                    $rules["{$base}.lat"] = ['nullable', 'numeric', 'between:-90,90'];
                    $rules["{$base}.lng"] = ['nullable', 'numeric', 'between:-180,180'];
                    break;
                case 'multiselect':
                    $rules[$base] = [$required ? 'required' : 'nullable', 'array'];
                    $rules["{$base}.*"] = ['string', 'max:150'];
                    break;
                case 'number':
                    $rules[$base] = [$required ? 'required' : 'nullable', 'numeric', 'min:0'];
                    break;
                case 'compass':
                    $rules[$base] = [$required ? 'required' : 'nullable', Rule::in(ClientBriefTemplate::compassOptions())];
                    break;
                default:
                    $rules[$base] = [$required ? 'required' : 'nullable', 'string', 'max:5000'];
            }
        }

        $request->validate($rules, [], $fields->mapWithKeys(fn (array $f) => [
            "answers.{$f['key']}" => $f['label'],
            "answers.{$f['key']}.url" => $f['label'],
            "files.{$f['key']}" => $f['label'],
        ])->all());

        $responses = [];
        $uploadDir = storage_path("app/private/prospect-surveys/{$survey->id}");

        foreach ($fields as $field) {
            $key = $field['key'];

            if ($field['type'] === 'files') {
                $allowedRefs = collect($field['reference_images'] ?? [])
                    ->filter(fn ($r) => is_array($r) && ! empty($r['url']))
                    ->keyBy('url');

                $selectedStudioRefs = collect((array) $request->input("selected_refs.{$key}", []))
                    ->map(fn ($u) => (string) $u)
                    ->unique()
                    ->filter(fn (string $url) => $allowedRefs->has($url))
                    ->map(function (string $url) use ($allowedRefs): array {
                        $ref = $allowedRefs->get($url);

                        return [
                            'url' => (string) $ref['url'],
                            'name' => (string) ($ref['name'] ?? 'Referensi Studio'),
                            'source' => 'studio_ref',
                        ];
                    })
                    ->values();

                $previousClientFiles = collect($previous[$key] ?? [])
                    ->filter(function (array $file) use ($allowedRefs): bool {
                        $url = (string) ($file['url'] ?? '');

                        return ($file['source'] ?? null) !== 'studio_ref' && ! $allowedRefs->has($url);
                    })
                    ->values();

                $keptClientFiles = $previousClientFiles
                    ->filter(fn (array $file) => in_array($file['url'], (array) $request->input("existing.{$key}", []), true))
                    ->map(fn (array $file): array => [
                        'url' => (string) $file['url'],
                        'name' => (string) ($file['name'] ?? 'Lampiran'),
                        'source' => 'client_upload',
                    ])
                    ->values();

                $realUploadDir = realpath($uploadDir);
                foreach (array_diff($previousClientFiles->pluck('url')->all(), $keptClientFiles->pluck('url')->all()) as $removedUrl) {
                    $removedUrlStr = (string) $removedUrl;
                    if (str_starts_with($removedUrlStr, '/uploads/brief-references/')) {
                        continue;
                    }
                    $removedName = basename((string) parse_url($removedUrlStr, PHP_URL_PATH));
                    if ($realUploadDir && $removedName !== '' && ! str_starts_with($removedName, 'ref-')) {
                        $candidate = realpath($realUploadDir.DIRECTORY_SEPARATOR.$removedName);
                        if ($candidate && str_starts_with($candidate, $realUploadDir.DIRECTORY_SEPARATOR) && is_file($candidate)) {
                            File::delete($candidate);
                        }
                    }
                }

                /** @var array<int, UploadedFile> $uploads */
                $uploads = $request->file("files.{$key}", []);
                foreach ($uploads as $upload) {
                    File::ensureDirectoryExists($uploadDir);
                    $filename = $this->storeOptimizedUpload($upload, $uploadDir);
                    $keptClientFiles->push([
                        'url' => route('prospect-surveys.public.file', ['token' => $survey->token, 'filename' => $filename], false),
                        'name' => $upload->getClientOriginalName(),
                        'source' => 'client_upload',
                    ]);
                }

                $responses[$key] = $selectedStudioRefs->concat($keptClientFiles)->values()->all();

                continue;
            }

            $responses[$key] = $request->input("answers.{$key}");
        }

        $survey->update([
            'responses' => $responses,
            'form_status' => 'submitted',
            'submitted_at' => now(),
        ]);
    }

    /**
     * Resize & convert uploaded survey photos to lightweight WebP (max 1400px, quality 80).
     */
    private function storeOptimizedUpload(UploadedFile $upload, string $uploadDir): string
    {
        $ext = strtolower($upload->guessExtension() ?: $upload->getClientOriginalExtension() ?: 'jpg');
        $uuid = (string) Str::uuid();

        if (in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true) && function_exists('imagecreatefromstring') && function_exists('imagewebp')) {
            $raw = @file_get_contents($upload->getRealPath());
            $src = $raw !== false ? @imagecreatefromstring($raw) : false;

            if ($src !== false) {
                $origW = imagesx($src);
                $origH = imagesy($src);
                $maxDim = 1400;
                $scale = ($origW > $maxDim || $origH > $maxDim)
                    ? min($maxDim / $origW, $maxDim / $origH)
                    : 1.0;

                $targetW = max(1, (int) round($origW * $scale));
                $targetH = max(1, (int) round($origH * $scale));

                $canvas = imagecreatetruecolor($targetW, $targetH);
                if ($canvas !== false) {
                    imagealphablending($canvas, false);
                    imagesavealpha($canvas, true);
                    $transparent = imagecolorallocatealpha($canvas, 0, 0, 0, 127);
                    imagefilledrectangle($canvas, 0, 0, $targetW, $targetH, $transparent);
                    imagecopyresampled($canvas, $src, 0, 0, 0, 0, $targetW, $targetH, $origW, $origH);

                    $webpName = "{$uuid}.webp";
                    $destPath = $uploadDir.DIRECTORY_SEPARATOR.$webpName;
                    $saved = @imagewebp($canvas, $destPath, 80);

                    imagedestroy($canvas);
                    imagedestroy($src);

                    if ($saved && is_file($destPath)) {
                        return $webpName;
                    }
                } else {
                    imagedestroy($src);
                }
            }
        }

        $filename = "{$uuid}.{$ext}";
        $upload->move($uploadDir, $filename);

        return $filename;
    }

    /**
     * Format a ProspectSurvey for Inertia index & detail views.
     *
     * @return array<string, mixed>
     */
    private function serializeListItem(ProspectSurvey $s): array
    {
        $fieldsCount = count($s->fields ?? []);
        $answeredCount = collect($s->responses ?? [])->filter(function ($v): bool {
            if (is_array($v)) {
                return count(array_filter($v, fn ($sub) => $sub !== null && $sub !== '')) > 0;
            }

            return $v !== null && trim((string) $v) !== '';
        })->count();

        $convertedUrl = null;
        if ($s->convertedProject) {
            $convertedUrl = $s->convertedProject->project_type === 'pembangunan'
                ? route('projects.field.show', $s->convertedProject->id)
                : route('projects.show', $s->convertedProject->id);
        }

        return [
            'id' => $s->id,
            'client_name' => $s->client_name,
            'client_phone' => $s->client_phone,
            'project_title' => $s->project_title,
            'location' => $s->location,
            'building_type' => $s->resolvedBuildingType(),
            'building_type_label' => Project::BUILDING_TYPES[$s->resolvedBuildingType()] ?? 'Rumah Hunian',
            'template_title' => $s->templateTitle(),
            'survey_date' => $s->survey_date?->format('Y-m-d'),
            'survey_date_formatted' => $s->survey_date?->translatedFormat('d M Y'),
            'prospect_status' => $s->prospect_status,
            'form_status' => $s->form_status,
            'public_url' => route('prospect-surveys.public.show', $s->token),
            'sent_at' => $s->sent_at?->translatedFormat('d M Y · H:i'),
            'submitted_at' => $s->submitted_at?->translatedFormat('d M Y · H:i'),
            'fields_count' => $fieldsCount,
            'answered_count' => $answeredCount,
            'converted_project_id' => $s->converted_project_id,
            'converted_project_name' => $s->convertedProject?->name,
            'converted_project_url' => $convertedUrl,
            'creator_name' => $s->creator?->name,
            'created_at_formatted' => $s->created_at?->translatedFormat('d M Y'),
        ];
    }
}
