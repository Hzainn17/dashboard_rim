<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\OfficeSetting;
use App\Models\Project;
use App\Models\ProjectClientEvaluation;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProjectClientEvaluationController extends Controller
{
    /**
     * Super Admin only: Display the Planning Client Evaluation recap dashboard (/evaluations).
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $picFilter = trim((string) $request->query('pic', 'all'));

        $planningProjects = Project::query()
            ->with(['members:id,name', 'clientEvaluation'])
            ->whereIn('project_type', Project::PLANNING_TYPES)
            ->orderByRaw("CASE WHEN status = 'done' THEN 0 WHEN status = 'final_review' THEN 1 ELSE 2 END")
            ->orderByDesc('updated_at')
            ->get();

        $allSubmitted = $planningProjects
            ->map(fn (Project $p): ?ProjectClientEvaluation => $p->clientEvaluation)
            ->filter(fn (?ProjectClientEvaluation $ev): bool => $ev !== null && $ev->status === 'submitted')
            ->values();

        $avgOf = function (string $column) use ($allSubmitted): ?float {
            $vals = $allSubmitted->pluck($column)->filter(fn ($v): bool => is_numeric($v) && (int) $v > 0);
            if ($vals->isEmpty()) {
                return null;
            }

            return round((float) $vals->avg(), 1);
        };

        $recommendYesCount = $allSubmitted->where('recommendation', 'yes')->count();
        $recommendRate = $allSubmitted->isNotEmpty()
            ? (int) round(($recommendYesCount / $allSubmitted->count()) * 100)
            : null;

        $completedOrFinalCount = $planningProjects
            ->whereIn('status', ['done', 'final_review'])
            ->count();

        $picOptions = $planningProjects
            ->map(fn (Project $p): string => $this->resolveProjectLeadName($p))
            ->filter(fn (string $name): bool => $name !== '-')
            ->unique()
            ->sort()
            ->values()
            ->all();

        $submittedItems = $planningProjects
            ->filter(fn (Project $p): bool => $p->clientEvaluation?->status === 'submitted')
            ->map(function (Project $p): array {
                /** @var ProjectClientEvaluation $ev */
                $ev = $p->clientEvaluation;

                return [
                    'id' => $ev->id,
                    'project_id' => $p->id,
                    'project_name' => $p->name,
                    'client_name' => $ev->respondent_name ?: $p->client_name,
                    'client_phone' => $p->client_phone,
                    'package_name' => $p->package_name ?: ($p->category ?: 'Paket 1'),
                    'project_status' => $p->status,
                    'pic_name' => $this->resolveProjectLeadName($p),
                    'average_score' => $ev->averageScore(),
                    'rating_design' => $ev->rating_design,
                    'rating_communication' => $ev->rating_communication,
                    'rating_timeliness' => $ev->rating_timeliness,
                    'rating_transparency' => $ev->rating_transparency,
                    'rating_overall' => $ev->rating_overall,
                    'recommendation' => $ev->recommendation,
                    'liked_most' => $ev->liked_most,
                    'improvement_notes' => $ev->improvement_notes,
                    'testimonial_permission' => $ev->testimonial_permission,
                    'submitted_at' => $ev->submitted_at?->translatedFormat('d M Y · H:i'),
                    'submitted_iso' => $ev->submitted_at?->toIso8601String(),
                    'public_url' => route('feedback.show', $ev->token),
                ];
            })
            ->filter(function (array $item) use ($search, $picFilter): bool {
                if ($picFilter !== '' && $picFilter !== 'all' && $item['pic_name'] !== $picFilter) {
                    return false;
                }
                if ($search !== '') {
                    $needle = mb_strtolower($search);
                    $haystack = mb_strtolower(
                        "{$item['project_name']} {$item['client_name']} {$item['pic_name']} {$item['liked_most']} {$item['improvement_notes']}"
                    );

                    return str_contains($haystack, $needle);
                }

                return true;
            })
            ->sortByDesc('submitted_iso')
            ->values();

        $pendingProjects = $planningProjects
            ->filter(fn (Project $p): bool => $p->clientEvaluation?->status !== 'submitted')
            ->map(function (Project $p): array {
                $ev = $p->clientEvaluation;

                return [
                    'project_id' => $p->id,
                    'project_name' => $p->name,
                    'client_name' => $p->client_name,
                    'client_phone' => $p->client_phone,
                    'package_name' => $p->package_name ?: ($p->category ?: 'Paket 1'),
                    'project_status' => $p->status,
                    'pic_name' => $this->resolveProjectLeadName($p),
                    'evaluation_status' => $ev?->status ?? 'not_created',
                    'sent_at' => $ev?->sent_at?->translatedFormat('d M Y · H:i'),
                    'public_url' => $ev ? route('feedback.show', $ev->token) : null,
                ];
            })
            ->values();

        return Inertia::render('Evaluations/Index', [
            'summary' => [
                'submitted_count' => $allSubmitted->count(),
                'completed_projects_count' => $completedOrFinalCount,
                'total_planning_projects' => $planningProjects->count(),
                'average_overall' => $avgOf('rating_overall'),
                'recommend_rate' => $recommendRate,
                'recommend_yes_count' => $recommendYesCount,
                'aspects' => [
                    'design' => $avgOf('rating_design'),
                    'communication' => $avgOf('rating_communication'),
                    'timeliness' => $avgOf('rating_timeliness'),
                    'transparency' => $avgOf('rating_transparency'),
                    'overall' => $avgOf('rating_overall'),
                ],
            ],
            'evaluations' => $submittedItems,
            'pendingProjects' => $pendingProjects,
            'picOptions' => $picOptions,
            'filters' => [
                'search' => $search,
                'pic' => $picFilter,
            ],
        ]);
    }

    /**
     * Super Admin only: Generate (if needed) and mark an evaluation link as sent for a planning project.
     */
    public function ensureAndSend(Request $request, Project $project): RedirectResponse
    {
        if (! in_array($project->project_type ?? 'perencanaan', Project::PLANNING_TYPES, true)) {
            return redirect()->back()->with('error', 'Form evaluasi saat ini hanya aktif untuk proyek Perencanaan.');
        }

        $evaluation = ProjectClientEvaluation::ensureForProject($project, $request->user()->id);

        if ($evaluation->status === 'draft') {
            $evaluation->update([
                'status' => 'sent',
                'sent_at' => now(),
            ]);
        } elseif ($evaluation->sent_at === null) {
            $evaluation->update(['sent_at' => now()]);
        }

        ActivityLog::record(
            action: 'evaluation.link_prepared',
            description: "{$request->user()->name} menyiapkan link evaluasi kepuasan klien untuk {$project->name}",
            reference: $project,
            user: $request->user(),
        );

        return redirect()->back()->with('success', "Link form evaluasi untuk '{$project->name}' siap dibagikan ke klien.");
    }

    /**
     * Super Admin only: Rotate token and unlock an evaluation link if needed.
     */
    public function regenerate(Request $request, Project $project): RedirectResponse
    {
        $evaluation = ProjectClientEvaluation::ensureForProject($project, $request->user()->id);

        $evaluation->update([
            'token' => Str::random(48),
            'status' => 'sent',
            'sent_at' => now(),
            'submitted_at' => null,
        ]);

        ActivityLog::record(
            action: 'evaluation.regenerated',
            description: "{$request->user()->name} memperbarui link evaluasi kepuasan klien untuk {$project->name}",
            reference: $project,
            user: $request->user(),
        );

        return redirect()->back()->with('success', "Link form evaluasi baru untuk '{$project->name}' berhasil dibuat.");
    }

    /**
     * Super Admin only: Export submitted client evaluations as CSV.
     */
    public function exportCsv(): StreamedResponse
    {
        $rows = ProjectClientEvaluation::query()
            ->with(['project.members:id,name'])
            ->where('status', 'submitted')
            ->orderByDesc('submitted_at')
            ->get();

        $filename = 'rekap-evaluasi-klien-rim-'.now()->format('Y-m-d').'.csv';

        return response()->streamDownload(function () use ($rows): void {
            $handle = fopen('php://output', 'w');
            if ($handle === false) {
                return;
            }

            fputcsv($handle, [
                'Tanggal Submit',
                'Nama Proyek',
                'Klien',
                'Paket',
                'PIC / Lead',
                'Desain (1-5)',
                'Komunikasi (1-5)',
                'Ketepatan Waktu (1-5)',
                'Transparansi Biaya (1-5)',
                'Kepuasan Keseluruhan (1-5)',
                'Rata-rata',
                'Rekomendasi',
                'Hal yang Disukai',
                'Masukan Perbaikan',
                'Izin Testimoni',
            ]);

            foreach ($rows as $ev) {
                $project = $ev->project;
                $recLabel = match ($ev->recommendation) {
                    'yes' => 'Pasti Rekomendasikan',
                    'maybe' => 'Mungkin',
                    'no' => 'Belum',
                    default => '-',
                };
                $permLabel = match ($ev->testimonial_permission) {
                    'public_named' => 'Boleh dengan Nama',
                    'public_anonymous' => 'Boleh Anonim',
                    default => 'Internal Saja',
                };

                fputcsv($handle, [
                    $this->escapeCsvCell($ev->submitted_at?->format('Y-m-d H:i') ?? ''),
                    $this->escapeCsvCell($project?->name ?? '-'),
                    $this->escapeCsvCell($ev->respondent_name ?: ($project?->client_name ?? '-')),
                    $this->escapeCsvCell($project?->package_name ?: ($project?->category ?? '-')),
                    $this->escapeCsvCell($project ? $this->resolveProjectLeadName($project) : '-'),
                    $ev->rating_design ?? '',
                    $ev->rating_communication ?? '',
                    $ev->rating_timeliness ?? '',
                    $ev->rating_transparency ?? '',
                    $ev->rating_overall ?? '',
                    $ev->averageScore() ?? '',
                    $this->escapeCsvCell($recLabel),
                    $this->escapeCsvCell($ev->liked_most ?? ''),
                    $this->escapeCsvCell($ev->improvement_notes ?? ''),
                    $this->escapeCsvCell($permLabel),
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Public: Display the client satisfaction & evaluation form (/feedback/{token}).
     */
    public function show(string $token): Response
    {
        $evaluation = ProjectClientEvaluation::query()
            ->with('project')
            ->where('token', $token)
            ->firstOrFail();

        $project = $evaluation->project;
        $office = OfficeSetting::current();

        return Inertia::render('ClientEvaluation/Form', [
            'token' => $evaluation->token,
            'status' => $evaluation->status,
            'submittedAt' => $evaluation->submitted_at?->translatedFormat('d M Y · H:i'),
            'project' => [
                'name' => $project->name,
                'client_name' => $evaluation->respondent_name ?: $project->client_name,
                'package_name' => $project->package_name ?: ($project->category ?: 'Perencanaan'),
                'location' => $project->cleanLocation(),
            ],
            'studioInfo' => [
                'name' => $office->office_name ?: 'RIM Projects',
                'logo_url' => $office->company_logo_url ?: '/rim-projects-logo.png',
            ],
            'evaluation' => $evaluation->status === 'submitted' ? [
                'rating_design' => $evaluation->rating_design,
                'rating_communication' => $evaluation->rating_communication,
                'rating_timeliness' => $evaluation->rating_timeliness,
                'rating_transparency' => $evaluation->rating_transparency,
                'rating_overall' => $evaluation->rating_overall,
                'average_score' => $evaluation->averageScore(),
                'recommendation' => $evaluation->recommendation,
                'respondent_name' => $evaluation->respondent_name,
            ] : null,
        ]);
    }

    /**
     * Public: Submit the client satisfaction & evaluation form (/feedback/{token}).
     */
    public function submit(Request $request, string $token): RedirectResponse
    {
        $evaluation = ProjectClientEvaluation::query()
            ->with('project')
            ->where('token', $token)
            ->firstOrFail();

        if ($evaluation->status === 'submitted') {
            return redirect()->back()->with('error', 'Terima kasih, form evaluasi untuk proyek ini sudah pernah dikirimkan sebelumnya.');
        }

        $validated = $request->validate([
            'respondent_name' => ['nullable', 'string', 'max:120'],
            'rating_design' => ['required', 'integer', 'min:1', 'max:5'],
            'rating_communication' => ['required', 'integer', 'min:1', 'max:5'],
            'rating_timeliness' => ['required', 'integer', 'min:1', 'max:5'],
            'rating_transparency' => ['required', 'integer', 'min:1', 'max:5'],
            'rating_overall' => ['required', 'integer', 'min:1', 'max:5'],
            'recommendation' => ['required', Rule::in(['yes', 'maybe', 'no'])],
            'liked_most' => ['nullable', 'string', 'max:2000'],
            'improvement_notes' => ['nullable', 'string', 'max:2000'],
            'testimonial_permission' => ['required', Rule::in(['public_named', 'public_anonymous', 'internal'])],
        ], [
            'rating_design.required' => 'Mohon berikan penilaian untuk Kualitas Desain.',
            'rating_communication.required' => 'Mohon berikan penilaian untuk Komunikasi & Respon Tim.',
            'rating_timeliness.required' => 'Mohon berikan penilaian untuk Ketepatan Waktu.',
            'rating_transparency.required' => 'Mohon berikan penilaian untuk Transparansi Biaya & Dokumen.',
            'rating_overall.required' => 'Mohon berikan penilaian untuk Kepuasan Keseluruhan.',
            'recommendation.required' => 'Mohon pilih kesediaan merekomendasikan layanan kami.',
        ]);

        $evaluation->update([
            'respondent_name' => trim((string) ($validated['respondent_name'] ?? '')) ?: $evaluation->project->client_name,
            'rating_design' => (int) $validated['rating_design'],
            'rating_communication' => (int) $validated['rating_communication'],
            'rating_timeliness' => (int) $validated['rating_timeliness'],
            'rating_transparency' => (int) $validated['rating_transparency'],
            'rating_overall' => (int) $validated['rating_overall'],
            'recommendation' => $validated['recommendation'],
            'liked_most' => trim((string) ($validated['liked_most'] ?? '')) ?: null,
            'improvement_notes' => trim((string) ($validated['improvement_notes'] ?? '')) ?: null,
            'testimonial_permission' => $validated['testimonial_permission'],
            'status' => 'submitted',
            'submitted_at' => now(),
        ]);

        ActivityLog::record(
            action: 'evaluation.submitted',
            description: "Klien {$evaluation->project->client_name} mengirimkan evaluasi kepuasan untuk proyek {$evaluation->project->name} (Skor {$evaluation->averageScore()}/5)",
            reference: $evaluation->project,
        );

        return redirect()->back()->with('success', 'Terima kasih banyak! Masukan Bapak/Ibu sangat berarti untuk peningkatan kualitas layanan kami.');
    }

    /**
     * Resolve Lead Architect / PIC display name for a project.
     */
    private function resolveProjectLeadName(Project $project): string
    {
        $lead = $project->members->first(
            fn (User $u): bool => str_contains(strtolower((string) ($u->pivot->role_in_project ?? '')), 'lead')
        ) ?? $project->members->first();

        return $lead?->name ?? '-';
    }

    /**
     * Prevent CSV formula injection (CWE-1236) in spreadsheet exports.
     */
    private function escapeCsvCell(mixed $value): string
    {
        $str = (string) ($value ?? '');
        if ($str !== '' && preg_match('/^[\t\r\n ]*[=+\-@]/', $str)) {
            return "'".$str;
        }

        return $str;
    }
}
