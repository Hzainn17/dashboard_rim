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
            'fields.*.reference_images' => ['nullable', 'array', 'max:6'],
            'fields.*.reference_images.*.url' => ['required_with:fields.*.reference_images', 'string', 'max:500'],
            'fields.*.reference_images.*.name' => ['nullable', 'string', 'max:180'],
        ]);

        $fields = collect($validated['fields'])->map(fn (array $field): array => array_filter([
            'key' => $field['key'],
            'section' => $field['section'],
            'label' => $field['label'],
            'type' => $field['type'],
            'required' => (bool) ($field['required'] ?? false),
            'options' => in_array($field['type'], ['select', 'multiselect'], true)
                ? array_values(array_filter($field['options'] ?? []))
                : null,
            'help' => $field['help'] ?? null,
            'reference_images' => ! empty($field['reference_images'])
                ? collect($field['reference_images'])
                    ->filter(fn (array $img): bool => ! empty($img['url']))
                    ->map(fn (array $img): array => [
                        'url' => (string) $img['url'],
                        'name' => (string) ($img['name'] ?? 'Referensi'),
                    ])
                    ->values()
                    ->all()
                : null,
        ], fn ($value) => $value !== null))->values()->all();

        $stageKey = $this->resolveStageKey($request);
        ProjectClientBrief::forProject($project, $stageKey)->update(['fields' => $fields]);

        return redirect()->back()->with('success', 'Pertanyaan formulir berhasil disimpan.');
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
        ProjectClientBrief::forProject($project, $stageKey)->update([
            'fields' => ClientBriefTemplate::forBuildingTypeAndStage($templateType, $stageKey),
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
            $templateTitle = 'Rangkuman Lengkap Brief Klien (Tahap 1–3)';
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
            $modeLabel = $stageParam === 'all' ? 'lengkap-tahap-1-3' : ($mode === 'blank' ? "blanko-{$stageParam}" : "hasil-{$stageParam}");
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
                    $hasExisting = ! empty($request->input("existing.{$key}")) || ! empty($previous[$key]);
                    $rules["files.{$key}"] = [($required && ! $hasExisting) ? 'required' : 'nullable', 'array', 'max:10'];
                    $rules["files.{$key}.*"] = ['file', 'mimes:jpg,jpeg,png,webp,heic,pdf', 'max:10240'];
                    $rules["existing.{$key}"] = ['nullable', 'array'];
                    $rules["existing.{$key}.*"] = ['string', 'max:500'];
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
                $previousUrls = collect($previous[$key] ?? [])->pluck('url')->all();
                $kept = collect($previous[$key] ?? [])
                    ->filter(fn (array $file) => in_array($file['url'], (array) $request->input("existing.{$key}", []), true))
                    ->values();

                $realUploadDir = realpath($uploadDir);
                foreach (array_diff($previousUrls, $kept->pluck('url')->all()) as $removedUrl) {
                    $removedName = basename((string) parse_url((string) $removedUrl, PHP_URL_PATH));
                    if ($realUploadDir && $removedName !== '') {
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
                    $kept->push([
                        'url' => route('brief.file', ['token' => $brief->token, 'filename' => $filename], false),
                        'name' => $upload->getClientOriginalName(),
                    ]);
                }

                $responses[$key] = $kept->values()->all();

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
