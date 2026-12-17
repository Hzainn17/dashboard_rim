<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\OfficeSetting;
use App\Models\Project;
use App\Models\ProjectClientBrief;
use App\Services\ClientBriefTemplate;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Contracts\View\View;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ProjectClientBriefController extends Controller
{
    /**
     * Save the customised brief form questions (/projects/{project}/brief).
     */
    public function updateFields(Request $request, Project $project): RedirectResponse
    {
        $this->authorizeManage($request, $project);

        $validated = $request->validate([
            'fields' => ['required', 'array', 'min:1', 'max:80'],
            'fields.*.key' => ['required', 'string', 'max:60', 'distinct', 'regex:/^[a-z0-9_]+$/'],
            'fields.*.section' => ['required', 'string', 'max:80'],
            'fields.*.label' => ['required', 'string', 'max:200'],
            'fields.*.type' => ['required', Rule::in(ClientBriefTemplate::fieldTypes())],
            'fields.*.required' => ['boolean'],
            'fields.*.options' => ['nullable', 'array', 'max:30'],
            'fields.*.options.*' => ['string', 'max:100'],
            'fields.*.help' => ['nullable', 'string', 'max:300'],
            'fields.*.reference_images' => ['nullable', 'array', 'max:12'],
            'fields.*.reference_images.*.url' => ['required_with:fields.*.reference_images', 'string', 'max:500'],
            'fields.*.reference_images.*.name' => ['nullable', 'string', 'max:180'],
            'fields.*.option_images' => ['nullable', 'array', 'max:30'],
            'fields.*.option_images.*' => ['nullable', 'string', 'max:500'],
            'apply_references_globally' => ['nullable', 'boolean'],
        ]);

        $stageKey = $this->resolveStageKey($request);
        $brief = ProjectClientBrief::forProject($project, $stageKey);
        $applyGlobally = $request->boolean('apply_references_globally');

        $fields = collect($validated['fields'])->map(function (array $field) use ($brief, $applyGlobally): array {
            $refImages = ! empty($field['reference_images'])
                ? collect($field['reference_images'])
                    ->filter(fn (array $img): bool => ! empty($img['url']))
                    ->map(function (array $img) use ($brief, $applyGlobally): array {
                        $url = (string) $img['url'];
                        if ($applyGlobally) {
                            $url = $this->promoteReferenceImageToGlobal($url, $brief);
                        }

                        return [
                            'url' => $url,
                            'name' => (string) ($img['name'] ?? 'Referensi'),
                        ];
                    })
                    ->values()
                    ->all()
                : null;

            $optionImages = null;
            if (! empty($field['option_images']) && is_array($field['option_images'])) {
                $mappedOptions = [];
                foreach ($field['option_images'] as $optLabel => $optUrl) {
                    $cleanLabel = trim((string) $optLabel);
                    $cleanUrl = trim((string) $optUrl);
                    if ($cleanLabel !== '' && $cleanUrl !== '') {
                        $mappedOptions[$cleanLabel] = $applyGlobally
                            ? $this->promoteReferenceImageToGlobal($cleanUrl, $brief)
                            : $cleanUrl;
                    }
                }
                if (! empty($mappedOptions)) {
                    $optionImages = $mappedOptions;
                }
            }

            return array_filter([
                'key' => $field['key'],
                'section' => $field['section'],
                'label' => $field['label'],
                'type' => $field['type'],
                'required' => (bool) ($field['required'] ?? false),
                'options' => in_array($field['type'], ['select', 'multiselect'], true)
                    ? array_values(array_filter($field['options'] ?? []))
                    : null,
                'help' => $field['help'] ?? null,
                'reference_images' => $refImages,
                'option_images' => $optionImages,
            ], fn ($value) => $value !== null);
        })->values()->all();

        $brief->update(['fields' => $fields]);

        if ($applyGlobally) {
            $syncedCount = $this->syncGlobalReferencesForStage($stageKey, $fields, $brief->id);

            return redirect()->back()->with(
                'success',
                $syncedCount > 0
                    ? "Pertanyaan & gambar referensi disimpan dan otomatis diterapkan ke {$syncedCount} proyek lain serta seluruh proyek baru."
                    : 'Pertanyaan & gambar referensi disimpan sebagai default global untuk seluruh proyek baru.',
            );
        }

        return redirect()->back()->with('success', 'Pertanyaan formulir berhasil disimpan.');
    }

    /**
     * Copy a private project brief reference image into public/uploads/brief-references
     * so every project's public client brief can load it seamlessly.
     */
    private function promoteReferenceImageToGlobal(string $url, ProjectClientBrief $brief): string
    {
        if (str_starts_with($url, '/uploads/brief-references/')) {
            return $url;
        }

        $path = (string) parse_url($url, PHP_URL_PATH);
        if (! str_contains($path, '/files/') && ! str_contains($path, '/file/')) {
            return $url;
        }

        $filename = basename($path);
        if ($filename === '' || ! preg_match('/^[a-zA-Z0-9._-]+$/', $filename)) {
            return $url;
        }

        $sourceDir = realpath(storage_path("app/private/client-briefs/{$brief->id}"));
        if (! $sourceDir) {
            return $url;
        }

        $sourcePath = realpath($sourceDir.DIRECTORY_SEPARATOR.$filename);
        if (! $sourcePath || ! str_starts_with($sourcePath, $sourceDir.DIRECTORY_SEPARATOR) || ! is_file($sourcePath)) {
            return $url;
        }

        $globalDir = public_path('uploads/brief-references');
        File::ensureDirectoryExists($globalDir);

        $destPath = $globalDir.DIRECTORY_SEPARATOR.$filename;
        if (! is_file($destPath)) {
            File::copy($sourcePath, $destPath);
        }

        return "/uploads/brief-references/{$filename}";
    }

    /**
     * Persist stage-level default reference images in OfficeSetting and sync across existing project briefs.
     *
     * @param  array<int, array<string, mixed>>  $fields
     */
    private function syncGlobalReferencesForStage(string $stageKey, array $fields, int $sourceBriefId): int
    {
        $setting = OfficeSetting::current();
        $allDefaults = is_array($setting->brief_default_references) ? $setting->brief_default_references : [];
        $stageDefaults = is_array($allDefaults[$stageKey] ?? null) ? $allDefaults[$stageKey] : [];
        $optionMapKey = "{$stageKey}:option_images";
        $stageOptionDefaults = is_array($allDefaults[$optionMapKey] ?? null) ? $allDefaults[$optionMapKey] : [];

        $touchedKeys = [];
        foreach ($fields as $field) {
            $key = (string) ($field['key'] ?? '');
            if ($key === '') {
                continue;
            }
            $touchedKeys[] = $key;
            if (! empty($field['reference_images']) && is_array($field['reference_images'])) {
                $stageDefaults[$key] = array_values($field['reference_images']);
            } else {
                unset($stageDefaults[$key]);
            }

            if (! empty($field['option_images']) && is_array($field['option_images'])) {
                $stageOptionDefaults[$key] = $field['option_images'];
            } else {
                unset($stageOptionDefaults[$key]);
            }
        }

        $allDefaults[$stageKey] = $stageDefaults;
        $allDefaults[$optionMapKey] = $stageOptionDefaults;
        $setting->update(['brief_default_references' => $allDefaults]);

        $syncedBriefs = 0;
        ProjectClientBrief::query()
            ->where('stage_key', $stageKey)
            ->where('id', '!=', $sourceBriefId)
            ->orderBy('id')
            ->chunkById(100, function ($briefs) use ($touchedKeys, $stageDefaults, $stageOptionDefaults, &$syncedBriefs): void {
                foreach ($briefs as $otherBrief) {
                    $otherFields = $otherBrief->fields;
                    if (! is_array($otherFields)) {
                        continue;
                    }

                    $changed = false;
                    $updatedFields = collect($otherFields)->map(function (array $field) use ($touchedKeys, $stageDefaults, $stageOptionDefaults, &$changed): array {
                        $key = (string) ($field['key'] ?? '');
                        if ($key === '' || ! in_array($key, $touchedKeys, true)) {
                            return $field;
                        }

                        if (! empty($stageDefaults[$key])) {
                            if (($field['reference_images'] ?? null) !== $stageDefaults[$key]) {
                                $field['reference_images'] = $stageDefaults[$key];
                                $changed = true;
                            }
                        } elseif (! empty($field['reference_images']) && is_array($field['reference_images'])) {
                            $remaining = array_values(array_filter(
                                $field['reference_images'],
                                fn (array $img): bool => ! str_starts_with((string) ($img['url'] ?? ''), '/uploads/brief-references/'),
                            ));
                            if (count($remaining) !== count($field['reference_images'])) {
                                if (empty($remaining)) {
                                    unset($field['reference_images']);
                                } else {
                                    $field['reference_images'] = $remaining;
                                }
                                $changed = true;
                            }
                        }

                        if (! empty($stageOptionDefaults[$key])) {
                            if (($field['option_images'] ?? null) !== $stageOptionDefaults[$key]) {
                                $field['option_images'] = $stageOptionDefaults[$key];
                                $changed = true;
                            }
                        } elseif (! empty($field['option_images']) && is_array($field['option_images'])) {
                            $remainingOpts = array_filter(
                                $field['option_images'],
                                fn (string $u): bool => ! str_starts_with($u, '/uploads/brief-references/'),
                            );
                            if (count($remainingOpts) !== count($field['option_images'])) {
                                if (empty($remainingOpts)) {
                                    unset($field['option_images']);
                                } else {
                                    $field['option_images'] = $remainingOpts;
                                }
                                $changed = true;
                            }
                        }

                        return $field;
                    })->values()->all();

                    if ($changed) {
                        $otherBrief->update(['fields' => $updatedFields]);
                        $syncedBriefs++;
                    }
                }
            });

        return $syncedBriefs;
    }

    /**
     * Upload a reference image for a brief question (visible to both client filling the form & owner/team).
     */
    public function uploadReferenceImage(Request $request, Project $project): JsonResponse
    {
        $this->authorizeManage($request, $project);

        $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'stage_key' => ['nullable', 'string', 'max:32'],
        ]);

        $stageKey = $this->resolveStageKey($request);
        $brief = ProjectClientBrief::forProject($project, $stageKey);
        $uploadDir = storage_path("app/private/client-briefs/{$brief->id}");
        File::ensureDirectoryExists($uploadDir);

        /** @var UploadedFile $image */
        $image = $request->file('image');
        $filename = $this->storeOptimizedBriefUpload($image, $uploadDir, 'ref-');

        return response()->json([
            'url' => route('brief.file', ['token' => $brief->token, 'filename' => $filename], false),
            'name' => $image->getClientOriginalName(),
        ]);
    }

    /**
     * Mark the brief form as sent to the client (/projects/{project}/brief/send).
     */
    public function markSent(Request $request, Project $project): RedirectResponse
    {
        $this->authorizeManage($request, $project);

        $stageKey = $this->resolveStageKey($request);
        $stageMeta = ClientBriefTemplate::stages()[$stageKey] ?? null;
        $brief = ProjectClientBrief::forProject($project, $stageKey);
        $brief->update([
            'status' => $brief->status === 'submitted' ? 'submitted' : 'sent',
            'sent_at' => now(),
        ]);

        $stageLabel = $stageMeta['short_label'] ?? 'Data Klien';

        ActivityLog::record(
            action: 'project.brief_sent',
            description: "{$request->user()->name} mengirim form {$stageLabel} ke klien {$project->client_name}",
            reference: $project,
            user: $request->user(),
        );

        return redirect()->back()->with('success', "Form {$stageLabel} ditandai sudah dikirim ke klien.");
    }

    /**
     * Unlock a submitted brief form so the client can edit or add answers using the same link
     * without losing any previously submitted responses or uploaded files.
     */
    public function unlock(Request $request, Project $project): RedirectResponse
    {
        $this->authorizeManage($request, $project);

        $stageKey = $this->resolveStageKey($request);
        $stageMeta = ClientBriefTemplate::stages()[$stageKey] ?? null;
        $stageLabel = $stageMeta['short_label'] ?? 'Data Klien';

        $brief = ProjectClientBrief::forProject($project, $stageKey);
        $brief->update([
            'status' => 'sent',
            'submitted_at' => null,
            'sent_at' => $brief->sent_at ?? now(),
        ]);

        ActivityLog::record(
            action: 'project.brief_unlocked',
            description: "{$request->user()->name} membuka kunci form {$stageLabel} agar klien {$project->client_name} dapat mengisi/mengedit kembali",
            reference: $project,
            user: $request->user(),
        );

        return redirect()->back()->with('success', "Kunci form {$stageLabel} berhasil dibuka. Data sebelumnya tetap tersimpan — klien bisa langsung membuka link yang sama untuk melengkapi atau mengubah jawaban.");
    }

    /**
     * Regenerate the public link token (/projects/{project}/brief/regenerate).
     */
    public function regenerate(Request $request, Project $project): RedirectResponse
    {
        $this->authorizeManage($request, $project);

        $stageKey = $this->resolveStageKey($request);
        ProjectClientBrief::forProject($project, $stageKey)->update(['token' => Str::random(40)]);

        return redirect()->back()->with('success', 'Link form baru berhasil dibuat. Link lama tidak berlaku lagi.');
    }

    /**
     * Apply one of the 3 official brief templates (Rumah Hunian / Komersial / Interior).
     */
    public function applyTemplate(Request $request, Project $project): RedirectResponse
    {
        $this->authorizeManage($request, $project);

        $validated = $request->validate([
            'building_type' => ['required', Rule::in(array_keys(Project::BUILDING_TYPES))],
        ]);

        $templateType = $validated['building_type'];
        $stageKey = $this->resolveStageKey($request);

        $project->update(['building_type' => $templateType]);
        $templateFields = ProjectClientBrief::applyGlobalReferencesToFields(
            ClientBriefTemplate::forBuildingTypeAndStage($templateType, $stageKey),
            $stageKey,
        );
        ProjectClientBrief::forProject($project, $stageKey)->update([
            'fields' => $templateFields,
        ]);

        $label = Project::BUILDING_TYPES[$templateType] ?? $templateType;

        return redirect()->back()->with('success', "Template formulir berhasil diganti ke {$label}.");
    }

    /**
     * Allow Admin / Lead Architect to manually fill or edit brief responses
     * (e.g. from field survey interviews before/after dealing).
     */
    public function updateResponses(Request $request, Project $project): RedirectResponse
    {
        $this->authorizeManage($request, $project);

        $stageKey = $this->resolveStageKey($request);
        $brief = ProjectClientBrief::forProject($project, $stageKey);
        $this->saveBriefResponses($request, $brief, false);

        ActivityLog::record(
            action: 'project.brief_updated',
            description: "{$request->user()->name} mengisi/memperbarui data form klien proyek {$project->name}",
            reference: $project,
            user: $request->user(),
        );

        return redirect()->back()->with('success', 'Data jawaban klien berhasil disimpan.');
    }

    /**
     * Studio-branded A4 PDF download or printable preview of the Client Brief (blank survey form or filled answers).
     */
    public function print(Request $request, Project $project): View|HttpResponse
    {
        if (! $project->isAccessibleBy($request->user())) {
            abort(403);
        }

        $stageParam = (string) $request->query('stage', 'survey');
        $office = OfficeSetting::current();
        $buildingType = $project->resolvedBuildingType();
        $templateLabels = ClientBriefTemplate::templateLabels();
        $stagesMeta = ClientBriefTemplate::stages();

        if ($stageParam === 'all') {
            $allBriefs = ProjectClientBrief::allStagesForProject($project);
            $brief = $allBriefs['survey'];
            $sections = [];
            $combinedResponses = [];

            foreach ($allBriefs as $sKey => $stageBrief) {
                $sTitle = $stagesMeta[$sKey]['label'] ?? strtoupper($sKey);
                foreach (($stageBrief->fields ?? []) as $field) {
                    $prefixedKey = "{$sKey}__{$field['key']}";
                    $sec = "{$sTitle} — ".($field['section'] ?? 'Umum');
                    $sections[$sec][] = [...$field, 'key' => $prefixedKey];
                    if (array_key_exists($field['key'], (array) ($stageBrief->responses ?? []))) {
                        $combinedResponses[$prefixedKey] = $stageBrief->responses[$field['key']];
                    }
                }
            }

            $hasResponses = ! empty(array_filter($combinedResponses, fn ($v) => $v !== null && $v !== '' && $v !== []));
            $mode = $request->query('mode', $hasResponses ? 'filled' : 'blank');
            if (! in_array($mode, ['blank', 'filled'], true)) {
                $mode = 'blank';
            }
            $responses = $mode === 'filled' ? $combinedResponses : [];
            $templateTitle = 'Rangkuman Lengkap Brief Klien (Tahap 1–2)';
        } else {
            $stageKey = array_key_exists($stageParam, $stagesMeta) ? $stageParam : 'survey';
            $brief = ProjectClientBrief::forProject($project, $stageKey);
            $hasResponses = ! empty(array_filter((array) ($brief->responses ?? []), fn ($v) => $v !== null && $v !== '' && $v !== []));
            $mode = $request->query('mode', $hasResponses ? 'filled' : 'blank');
            if (! in_array($mode, ['blank', 'filled'], true)) {
                $mode = 'blank';
            }

            $sections = [];
            foreach (($brief->fields ?? []) as $field) {
                $sec = $field['section'] ?? 'Umum';
                if (! isset($sections[$sec])) {
                    $sections[$sec] = [];
                }
                $sections[$sec][] = $field;
            }
            $responses = $mode === 'filled' ? ($brief->responses ?? []) : [];
            $templateTitle = $stageKey === 'survey'
                ? ($templateLabels[$buildingType] ?? 'Formulir Informasi Klien')
                : ($stagesMeta[$stageKey]['label'] ?? 'Formulir Informasi Klien');
        }

        $logoRel = $office->company_logo_url ?: '/rim-projects-logo.png';
        $logoPath = public_path(ltrim($logoRel, '/'));
        $logoDataUri = is_file($logoPath)
            ? 'data:'.(mime_content_type($logoPath) ?: 'image/png').';base64,'.base64_encode((string) file_get_contents($logoPath))
            : null;

        $viewData = [
            'project' => $project,
            'brief' => $brief,
            'office' => $office,
            'buildingType' => $buildingType,
            'templateTitle' => $templateTitle,
            'sections' => $sections,
            'responses' => $responses,
            'mode' => $mode,
            'hasResponses' => $hasResponses,
            'isInterior' => $buildingType === 'interior',
            'logoDataUri' => $logoDataUri,
        ];

        if ($request->boolean('download')) {
            $slugName = Str::slug($project->name) ?: 'proyek';
            $modeLabel = $stageParam === 'all' ? 'lengkap-tahap-1-2' : ($mode === 'blank' ? "blanko-{$stageParam}" : "hasil-{$stageParam}");
            $filename = "Formulir-Klien-{$slugName}-{$modeLabel}.pdf";

            return Pdf::loadView('projects.brief-pdf', $viewData)
                ->setPaper('a4', 'portrait')
                ->download($filename);
        }

        return view('projects.brief-print', $viewData);
    }

    /**
     * Public client-facing brief form (/brief/{token}).
     */
    public function show(string $token): Response
    {
        $brief = ProjectClientBrief::query()->with('project')->where('token', $token)->firstOrFail();
        $office = OfficeSetting::current();
        $buildingType = $brief->project->resolvedBuildingType();
        $templateLabels = ClientBriefTemplate::templateLabels();
        $stagesMeta = ClientBriefTemplate::stages();
        $stageKey = $brief->stage_key ?: 'survey';
        $stageTitle = $stageKey === 'survey'
            ? ($templateLabels[$buildingType] ?? 'Formulir Informasi Klien')
            : ($stagesMeta[$stageKey]['label'] ?? 'Formulir Informasi Klien');

        return Inertia::render('ClientBrief/Form', [
            'token' => $brief->token,
            'project' => [
                'name' => $brief->project->name,
                'client_name' => $brief->project->client_name,
                'package_name' => $brief->project->package_name ?: $brief->project->category,
                'building_type' => $buildingType,
                'template_title' => $stageTitle,
            ],
            'studioInfo' => [
                'name' => $office->office_name ?: config('app.name'),
                'logo_url' => $office->company_logo_url ?: '/rim-projects-logo.png',
            ],
            'fields' => $brief->fields ?? [],
            'responses' => (object) ($brief->responses ?? []),
            'compassOptions' => ClientBriefTemplate::compassOptions(),
            'submittedAt' => $brief->submitted_at?->translatedFormat('d F Y, H:i'),
        ]);
    }

    /**
     * Store the client's answers (/brief/{token}).
     */
    public function submit(Request $request, string $token): RedirectResponse
    {
        $brief = ProjectClientBrief::query()->with('project')->where('token', $token)->firstOrFail();

        if ($brief->status === 'submitted' && $brief->submitted_at !== null) {
            abort(403, 'Formulir brief ini sudah dikirim dan dikunci. Silakan hubungi tim RIM Projects jika memerlukan perubahan.');
        }

        $this->saveBriefResponses($request, $brief, true);

        ActivityLog::record(
            action: 'project.brief_submitted',
            description: "Klien {$brief->project->client_name} mengisi data eksisting proyek {$brief->project->name}",
            reference: $brief->project,
            user: $brief->project->owner,
        );

        return redirect()->back()->with('success', 'Terima kasih! Data Anda berhasil dikirim ke tim arsitek RIM.');
    }

    /**
     * Serve an uploaded client-brief file from private storage with safe headers.
     */
    public function servePublicFile(string $token, string $filename): BinaryFileResponse
    {
        if (! preg_match('/^[a-zA-Z0-9._-]+$/', $filename) || str_contains($filename, '..')) {
            abort(404);
        }

        $brief = ProjectClientBrief::query()->where('token', $token)->firstOrFail();
        $baseDir = realpath(storage_path("app/private/client-briefs/{$brief->id}"));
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
     * Validate and persist brief answers + uploaded files.
     */
    private function saveBriefResponses(Request $request, ProjectClientBrief $brief, bool $strictRequired): void
    {
        $fields = collect($brief->fields ?? []);
        $previous = $brief->responses ?? [];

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
        $uploadDir = storage_path("app/private/client-briefs/{$brief->id}");

        foreach ($fields as $field) {
            $key = $field['key'];

            if ($field['type'] === 'files') {
                $allowedRefs = collect($field['reference_images'] ?? [])
                    ->filter(fn ($r) => is_array($r) && ! empty($r['url']))
                    ->keyBy('url');

                $selectedRefUrls = collect((array) $request->input("selected_refs.{$key}", []))
                    ->map(fn ($u) => (string) $u)
                    ->unique()
                    ->values();

                $selectedStudioRefs = $selectedRefUrls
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

                $existingRequestedUrls = (array) $request->input("existing.{$key}", []);
                $keptClientFiles = $previousClientFiles
                    ->filter(fn (array $file) => in_array($file['url'], $existingRequestedUrls, true))
                    ->map(fn (array $file): array => [
                        'url' => (string) $file['url'],
                        'name' => (string) ($file['name'] ?? 'Lampiran'),
                        'source' => 'client_upload',
                    ])
                    ->values();

                $realUploadDir = realpath($uploadDir);
                $removedClientUrls = array_diff(
                    $previousClientFiles->pluck('url')->all(),
                    $keptClientFiles->pluck('url')->all(),
                );
                foreach ($removedClientUrls as $removedUrl) {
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
                    $filename = $this->storeOptimizedBriefUpload($upload, $uploadDir);
                    $keptClientFiles->push([
                        'url' => route('brief.file', ['token' => $brief->token, 'filename' => $filename], false),
                        'name' => $upload->getClientOriginalName(),
                        'source' => 'client_upload',
                    ]);
                }

                $responses[$key] = $selectedStudioRefs->concat($keptClientFiles)->values()->all();

                continue;
            }

            $responses[$key] = $request->input("answers.{$key}");
        }

        $brief->update([
            'responses' => $responses,
            'status' => 'submitted',
            'submitted_at' => now(),
        ]);
    }

    /**
     * Resize & convert uploaded images to lightweight WebP (max 1400px, quality 80)
     * so multi-photo client briefs load smoothly on every device without crashing memory.
     */
    private function storeOptimizedBriefUpload(UploadedFile $upload, string $uploadDir, string $prefix = ''): string
    {
        $ext = strtolower($upload->guessExtension() ?: $upload->getClientOriginalExtension() ?: 'jpg');
        $uuid = $prefix.(string) Str::uuid();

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

    private function resolveStageKey(Request $request): string
    {
        $raw = (string) $request->input('stage_key', $request->query('stage', 'survey'));

        return array_key_exists($raw, ClientBriefTemplate::stages()) ? $raw : 'survey';
    }

    private function authorizeManage(Request $request, Project $project): void
    {
        $user = $request->user();
        $isLead = $project->members()
            ->where('users.id', $user->id)
            ->wherePivot('role_in_project', 'like', '%Lead%')
            ->exists();

        if (! $user->isAdmin() && $project->owner_id !== $user->id && ! $isLead) {
            abort(403);
        }
    }
}
