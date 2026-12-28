<?php

namespace App\Services;

use App\Models\ConstructionDailyReport;
use App\Models\Project;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

class HolsiteDailyReportPdfImportService
{
    /**
     * @var array<string, int>
     */
    private const ID_MONTHS = [
        'januari' => 1, 'jan' => 1,
        'februari' => 2, 'feb' => 2,
        'maret' => 3, 'mar' => 3,
        'april' => 4, 'apr' => 4,
        'mei' => 5, 'may' => 5,
        'juni' => 6, 'jun' => 6,
        'juli' => 7, 'jul' => 7,
        'agustus' => 8, 'agu' => 8, 'agt' => 8, 'aug' => 8,
        'september' => 9, 'sep' => 9, 'sept' => 9,
        'oktober' => 10, 'okt' => 10, 'oct' => 10,
        'november' => 11, 'nov' => 11,
        'desember' => 12, 'des' => 12, 'dec' => 12,
    ];

    public function __construct(
        public ConstructionFinanceService $finance,
    ) {}

    /**
     * Parse raw PDF binary exported from Holsite Daily Report (LHP) — supports both Client & Company PDFs.
     *
     * @return array{
     *     report_date: ?string,
     *     weather: string,
     *     weather_label: string,
     *     work_items: list<array{title: string, area: string, volume: string, status: string, notes: string}>,
     *     photos: list<array{type: string, work_item_index: ?int, bytes: string, extension: string}>,
     *     issues: ?string,
     *     notes: ?string,
     *     reporter_name: ?string,
     *     raw_tokens_count: int
     * }
     */
    public function parsePdfBinary(string $rawPdf): array
    {
        $objects = $this->indexPdfObjects($rawPdf);
        $pageObjIds = $this->resolvePageObjectIds($objects);

        /** @var list<array{kind: 'text'|'image', value: string, xobject_id?: int}> $tokens */
        $tokens = [];

        foreach ($pageObjIds as $pageObjId) {
            $pageBody = $objects[$pageObjId] ?? '';
            if ($pageBody === '') {
                continue;
            }

            $xobjectMap = $this->resolvePageXObjectMap($pageBody, $objects);
            $contentStreams = $this->resolvePageContentStreams($pageBody, $objects);

            foreach ($contentStreams as $stream) {
                preg_match_all('/\[(?:<[0-9A-Fa-f\s]*>|\((?:\\\\.|[^\\\\)])*\)|[\-0-9.\s]+)+\]\s*TJ|\((?:\\\\.|[^\\\\)])*\)\s*Tj|<([0-9A-Fa-f\s]+)>\s*Tj|(\/[A-Za-z0-9_.\-]+)\s+Do/s', $stream, $matches, PREG_SET_ORDER);

                foreach ($matches as $m) {
                    $full = $m[0];
                    if (isset($m[2]) && $m[2] !== '' && str_ends_with(trim($full), 'Do')) {
                        $xName = ltrim($m[2], '/');
                        if (isset($xobjectMap[$xName])) {
                            $tokens[] = [
                                'kind' => 'image',
                                'value' => $xName,
                                'xobject_id' => $xobjectMap[$xName],
                            ];
                        }

                        continue;
                    }

                    $decoded = $this->decodeTextOperator($full);
                    if ($decoded !== '') {
                        $tokens[] = [
                            'kind' => 'text',
                            'value' => $decoded,
                        ];
                    }
                }
            }
        }

        return $this->extractStructuredReport($tokens, $objects);
    }

    /**
     * Import multiple uploaded Holsite LHP PDFs into a project idempotently by (project_id, report_date).
     *
     * @param  list<UploadedFile>  $files
     * @return array{
     *     imported: int,
     *     updated: int,
     *     skipped: int,
     *     photos_extracted: int,
     *     warnings: list<string>
     * }
     */
    public function importFiles(Project $project, array $files, int $fallbackUserId, bool $overwrite = false): array
    {
        $imported = 0;
        $updated = 0;
        $skipped = 0;
        $photosExtracted = 0;
        $warnings = [];

        $usersByLowerName = User::query()
            ->get(['id', 'name'])
            ->mapWithKeys(fn (User $u): array => [mb_strtolower(trim($u->name)) => $u->id])
            ->all();

        foreach ($files as $file) {
            if (! $file instanceof UploadedFile || ! $file->isValid()) {
                $warnings[] = 'Ada 1 file PDF yang tidak valid atau gagal diunggah.';

                continue;
            }

            $originalName = $file->getClientOriginalName();
            $raw = @file_get_contents($file->getRealPath());
            if ($raw === false || $raw === '') {
                $warnings[] = "File \"{$originalName}\" kosong atau tidak bisa dibaca.";

                continue;
            }

            $parsed = $this->parsePdfBinary($raw);
            if (! $parsed['report_date']) {
                $warnings[] = "Tanggal laporan tidak terdeteksi pada file \"{$originalName}\".";

                continue;
            }

            $reportDate = $parsed['report_date'];
            $existing = ConstructionDailyReport::query()
                ->where('project_id', $project->id)
                ->whereDate('report_date', $reportDate)
                ->first();

            if ($existing && ! $overwrite) {
                $skipped++;

                continue;
            }

            $storedPhotos = [];
            $uploadDir = public_path('uploads/construction');
            File::ensureDirectoryExists($uploadDir);
            foreach ($parsed['photos'] as $idx => $photo) {
                $ext = $photo['extension'] ?: 'jpg';
                $filename = 'holsite-'.$reportDate.'-'.Str::lower(Str::random(10)).'-'.($idx + 1).'.'.$ext;
                file_put_contents($uploadDir.DIRECTORY_SEPARATOR.$filename, $photo['bytes']);
                $storedPhotos[] = [
                    'type' => in_array($photo['type'], ['before', 'after', 'progress'], true) ? $photo['type'] : 'progress',
                    'url' => "/uploads/construction/{$filename}",
                    'caption' => '',
                    'work_item_index' => $photo['work_item_index'],
                ];
                $photosExtracted++;
            }

            $reporterId = $fallbackUserId;
            if (! empty($parsed['reporter_name'])) {
                $key = mb_strtolower(trim($parsed['reporter_name']));
                if (isset($usersByLowerName[$key])) {
                    $reporterId = $usersByLowerName[$key];
                }
            }

            $workSummary = count($parsed['work_items']) > 0
                ? implode("\n", array_map(
                    fn (array $item, int $idx): string => ($idx + 1).'. '.$item['title'],
                    $parsed['work_items'],
                    array_keys($parsed['work_items']),
                ))
                : "Laporan Harian Proyek tanggal {$reportDate} (diimpor dari Holsite PDF).";

            DB::transaction(function () use ($project, $existing, $reportDate, $parsed, $storedPhotos, $reporterId, $workSummary, &$imported, &$updated): void {
                if ($existing) {
                    $existing->update([
                        'weather_morning' => $parsed['weather'],
                        'weather_afternoon' => $parsed['weather'],
                        'status' => 'final',
                        'work_summary' => $workSummary,
                        'work_items' => $parsed['work_items'],
                        'issues' => $parsed['issues'],
                        'tomorrow_plan' => $parsed['notes'],
                        'photos' => $storedPhotos,
                        'created_by' => $reporterId,
                    ]);
                    $updated++;

                    return;
                }

                $carbonDate = Carbon::parse($reportDate);
                $refNo = $this->finance->nextMonthlyRef('construction_daily_reports', 'LHP', $carbonDate);

                ConstructionDailyReport::query()->create([
                    'ref_no' => $refNo,
                    'project_id' => $project->id,
                    'report_date' => $carbonDate->format('Y-m-d'),
                    'weather_morning' => $parsed['weather'],
                    'weather_afternoon' => $parsed['weather'],
                    'progress_percent' => $project->progress_percent,
                    'status' => 'final',
                    'work_summary' => $workSummary,
                    'work_items' => $parsed['work_items'],
                    'issues' => $parsed['issues'],
                    'tomorrow_plan' => $parsed['notes'],
                    'photos' => $storedPhotos,
                    'created_by' => $reporterId,
                ]);
                $imported++;
            });
        }

        return [
            'imported' => $imported,
            'updated' => $updated,
            'skipped' => $skipped,
            'photos_extracted' => $photosExtracted,
            'warnings' => $warnings,
        ];
    }

    /**
     * @return array<int, string>
     */
    private function indexPdfObjects(string $rawPdf): array
    {
        $objects = [];
        if (preg_match_all('/(\d+)\s+0\s+obj\b(.*?)endobj/s', $rawPdf, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $m) {
                $objects[(int) $m[1]] = $m[2];
            }
        }

        return $objects;
    }

    /**
     * @param  array<int, string>  $objects
     * @return list<int>
     */
    private function resolvePageObjectIds(array $objects): array
    {
        $rootId = null;
        foreach ($objects as $id => $body) {
            if (preg_match('/\/Type\s*\/Catalog\b/', $body) && preg_match('/\/Pages\s+(\d+)\s+0\s+R/', $body, $m)) {
                $rootId = (int) $m[1];
                break;
            }
        }

        if ($rootId !== null) {
            $collected = $this->collectPagesFromNode($rootId, $objects);
            if ($collected !== []) {
                return $collected;
            }
        }

        $fallback = [];
        foreach ($objects as $id => $body) {
            if (preg_match('/\/Type\s*\/Page\b(?!\s*s)/', $body)) {
                $fallback[] = $id;
            }
        }
        sort($fallback);

        return $fallback;
    }

    /**
     * @param  array<int, string>  $objects
     * @param  array<int, bool>  $visited
     * @return list<int>
     */
    private function collectPagesFromNode(int $nodeId, array $objects, array &$visited = []): array
    {
        if (isset($visited[$nodeId]) || ! isset($objects[$nodeId])) {
            return [];
        }
        $visited[$nodeId] = true;
        $body = $objects[$nodeId];

        if (preg_match('/\/Type\s*\/Page\b(?!\s*s)/', $body)) {
            return [$nodeId];
        }

        $pages = [];
        if (preg_match('/\/Kids\s*\[(.*?)\]/s', $body, $m)) {
            if (preg_match_all('/(\d+)\s+0\s+R/', $m[1], $kids)) {
                foreach ($kids[1] as $kidId) {
                    array_push($pages, ...$this->collectPagesFromNode((int) $kidId, $objects, $visited));
                }
            }
        }

        return $pages;
    }

    /**
     * @param  array<int, string>  $objects
     * @return array<string, int>
     */
    private function resolvePageXObjectMap(string $pageBody, array $objects): array
    {
        $resourcesBody = '';
        if (preg_match('/\/Resources\s+(\d+)\s+0\s+R/', $pageBody, $m)) {
            $resourcesBody = $objects[(int) $m[1]] ?? '';
        } elseif (preg_match('/\/Resources\s*<<(.*?)>>/s', $pageBody, $m)) {
            $resourcesBody = $m[1];
        }

        if ($resourcesBody === '') {
            return [];
        }

        $xobjDict = '';
        if (preg_match('/\/XObject\s+(\d+)\s+0\s+R/', $resourcesBody, $m)) {
            $xobjDict = $objects[(int) $m[1]] ?? '';
        } elseif (preg_match('/\/XObject\s*<<(.*?)>>/s', $resourcesBody, $m)) {
            $xobjDict = $m[1];
        }

        $map = [];
        if ($xobjDict !== '' && preg_match_all('/\/([A-Za-z0-9_.\-]+)\s+(\d+)\s+0\s+R/', $xobjDict, $ms, PREG_SET_ORDER)) {
            foreach ($ms as $pair) {
                $map[$pair[1]] = (int) $pair[2];
            }
        }

        return $map;
    }

    /**
     * @param  array<int, string>  $objects
     * @return list<string>
     */
    private function resolvePageContentStreams(string $pageBody, array $objects): array
    {
        $streamIds = [];
        if (preg_match('/\/Contents\s*\[(.*?)\]/s', $pageBody, $m)) {
            if (preg_match_all('/(\d+)\s+0\s+R/', $m[1], $refs)) {
                foreach ($refs[1] as $refId) {
                    $streamIds[] = (int) $refId;
                }
            }
        } elseif (preg_match('/\/Contents\s+(\d+)\s+0\s+R/', $pageBody, $m)) {
            $streamIds[] = (int) $m[1];
        }

        $streams = [];
        foreach ($streamIds as $id) {
            $body = $objects[$id] ?? '';
            $data = $this->extractDecodedStream($body);
            if ($data !== null) {
                $streams[] = $data;
            }
        }

        return $streams;
    }

    private function extractDecodedStream(string $objBody): ?string
    {
        if (! preg_match('/stream\r?\n(.*?)\r?\nendstream/s', $objBody, $m)) {
            return null;
        }
        $rawStream = $m[1];

        if (str_contains($objBody, 'FlateDecode')) {
            $decoded = @gzuncompress($rawStream);
            if ($decoded === false) {
                $decoded = @gzinflate($rawStream);
            }

            return $decoded !== false ? $decoded : null;
        }

        return $rawStream;
    }

    private function extractRawStreamBytes(string $objBody): ?string
    {
        if (! preg_match('/stream\r?\n(.*?)\r?\nendstream/s', $objBody, $m)) {
            return null;
        }

        return $m[1];
    }

    private function decodeTextOperator(string $op): string
    {
        $out = '';

        if (preg_match_all('/<([0-9A-Fa-f\s]+)>|\(((?:\\\\.|[^\\\\)])*)\)/s', $op, $parts, PREG_SET_ORDER)) {
            foreach ($parts as $p) {
                if (! empty($p[1])) {
                    $hex = preg_replace('/\s+/', '', $p[1]);
                    if ($hex !== null && strlen($hex) % 2 === 1) {
                        $hex .= '0';
                    }
                    $bin = $hex ? @hex2bin($hex) : false;
                    if ($bin !== false) {
                        $out .= mb_convert_encoding($bin, 'UTF-8', 'Windows-1252');
                    }
                } elseif (isset($p[2])) {
                    $lit = stripcslashes($p[2]);
                    $out .= mb_convert_encoding($lit, 'UTF-8', 'Windows-1252');
                }
            }
        }

        return $out;
    }

    /**
     * @param  list<array{kind: 'text'|'image', value: string, xobject_id?: int}>  $tokens
     * @param  array<int, string>  $objects
     * @return array{
     *     report_date: ?string,
     *     weather: string,
     *     weather_label: string,
     *     work_items: list<array{title: string, area: string, volume: string, status: string, notes: string}>,
     *     photos: list<array{type: string, work_item_index: ?int, bytes: string, extension: string}>,
     *     issues: ?string,
     *     notes: ?string,
     *     reporter_name: ?string,
     *     raw_tokens_count: int
     * }
     */
    private function extractStructuredReport(array $tokens, array $objects): array
    {
        $section = 'header';
        $photoSlot = 'progress';
        $dateParts = [];
        $weatherParts = [];
        $issueParts = [];
        $noteParts = [];
        $reporterParts = [];

        /** @var list<array{title: string, area: string, volume: string, status: string, notes: string}> $workItems */
        $workItems = [];
        $currentItemIdx = null;
        $awaitingItemTitle = false;
        $skippingBadge = false;

        /** @var list<array{type: string, work_item_index: ?int, bytes: string, extension: string}> $photos */
        $photos = [];

        $count = count($tokens);
        for ($i = 0; $i < $count; $i++) {
            $tok = $tokens[$i];

            if ($tok['kind'] === 'image') {
                if ($section === 'pekerjaan' && $currentItemIdx !== null && isset($tok['xobject_id'])) {
                    $objBody = $objects[$tok['xobject_id']] ?? '';
                    if (str_contains($objBody, '/Subtype /Image') && str_contains($objBody, 'DCTDecode')) {
                        $imgBytes = $this->extractRawStreamBytes($objBody);
                        if ($imgBytes !== null && str_starts_with($imgBytes, "\xFF\xD8")) {
                            $photos[] = [
                                'type' => $photoSlot,
                                'work_item_index' => $currentItemIdx,
                                'bytes' => $imgBytes,
                                'extension' => 'jpg',
                            ];
                        }
                    }
                }

                continue;
            }

            $raw = $tok['value'];
            $trimmed = trim($raw);
            if ($trimmed === '') {
                continue;
            }

            // Skip running footer lines
            if (
                $trimmed === 'Daily Report (LHP)'
                || str_starts_with($trimmed, '· PRJ-')
                || preg_match('/^Halaman\s+\d+\s+dari\s+\d+$/i', $trimmed)
            ) {
                continue;
            }

            $upper = mb_strtoupper($trimmed);

            if ($upper === 'TANGGAL') {
                $section = 'tanggal';

                continue;
            }
            if ($upper === 'CUACA') {
                $section = 'cuaca';

                continue;
            }
            if ($upper === 'KEHADIRAN') {
                $section = 'kehadiran';

                continue;
            }
            if ($upper === 'PEKERJAAN') {
                $section = 'pekerjaan';
                $skippingBadge = true;
                $awaitingItemTitle = false;

                continue;
            }
            if ($upper === 'PEMBELIAN MATERIAL') {
                $section = 'pembelian';

                continue;
            }
            if ($upper === 'KENDALA') {
                $section = 'kendala';

                continue;
            }
            if ($upper === 'CATATAN') {
                $section = 'catatan';

                continue;
            }
            if (str_starts_with($trimmed, 'Penginput:')) {
                $section = 'penginput';
                $after = trim(substr($trimmed, strlen('Penginput:')));
                if ($after !== '') {
                    $reporterParts[] = $after;
                }

                continue;
            }

            if ($section === 'tanggal') {
                $dateParts[] = $raw;
            } elseif ($section === 'cuaca') {
                $weatherParts[] = $raw;
            } elseif ($section === 'pekerjaan') {
                if ($skippingBadge) {
                    if (preg_match('/^\d+$/', $trimmed)) {
                        continue;
                    }
                    if (strtolower($trimmed) === 'item') {
                        $skippingBadge = false;

                        continue;
                    }
                    $skippingBadge = false;
                }

                if ($upper === 'SEBELUM') {
                    $photoSlot = 'before';
                    $awaitingItemTitle = false;

                    continue;
                }
                if ($upper === 'SESUDAH') {
                    $photoSlot = 'after';
                    $awaitingItemTitle = false;

                    continue;
                }
                if ($this->isPlaceholderDash($trimmed)) {
                    continue;
                }

                // Number marker for a new work item (1, 2, 3, ...)
                if (preg_match('/^\d{1,3}$/', $trimmed) && ! $awaitingItemTitle) {
                    $num = (int) $trimmed;
                    if ($num === count($workItems) + 1) {
                        $awaitingItemTitle = true;

                        continue;
                    }
                }

                if ($awaitingItemTitle) {
                    $workItems[] = [
                        'title' => $trimmed,
                        'area' => '',
                        'volume' => '',
                        'status' => 'selesai',
                        'notes' => '',
                    ];
                    $currentItemIdx = count($workItems) - 1;
                    $awaitingItemTitle = false;
                    $photoSlot = 'progress';

                    continue;
                }

                if ($currentItemIdx !== null && $photoSlot === 'progress') {
                    // Continuation fragment of the item title (e.g., wrapped onto next line)
                    $workItems[$currentItemIdx]['title'] = trim($workItems[$currentItemIdx]['title'].' '.$trimmed);
                } elseif ($currentItemIdx !== null && ($photoSlot === 'before' || $photoSlot === 'after')) {
                    $prefix = $photoSlot === 'before' ? 'Sebelum' : 'Sesudah';
                    $existingNote = $workItems[$currentItemIdx]['notes'];
                    $workItems[$currentItemIdx]['notes'] = trim(
                        ($existingNote !== '' ? $existingNote.'; ' : '')."{$prefix}: {$trimmed}"
                    );
                }
            } elseif ($section === 'kendala') {
                if (! $this->isPlaceholderDash($trimmed)) {
                    $issueParts[] = $raw;
                }
            } elseif ($section === 'catatan') {
                if (! $this->isPlaceholderDash($trimmed)) {
                    // Skip the 2-letter avatar initials right before "Penginput:"
                    $nextTok = $tokens[$i + 1]['value'] ?? '';
                    if (preg_match('/^[A-Z]{1,2}$/', $trimmed) && str_starts_with(trim($nextTok), 'Penginput:')) {
                        continue;
                    }
                    $noteParts[] = $raw;
                }
            } elseif ($section === 'penginput') {
                $reporterParts[] = $raw;
            }
        }

        $dateStr = trim(implode('', $dateParts));
        $weatherRaw = trim(implode('', $weatherParts));
        $weatherKey = $this->mapWeather($weatherRaw);
        $issuesText = trim(implode('', $issueParts));
        $notesText = trim(implode('', $noteParts));
        $reporterText = trim(implode('', $reporterParts));

        return [
            'report_date' => $this->parseIndonesianDate($dateStr),
            'weather' => $weatherKey,
            'weather_label' => ConstructionDailyReport::WEATHERS[$weatherKey] ?? 'Cerah',
            'work_items' => $workItems,
            'photos' => $photos,
            'issues' => $issuesText !== '' ? $issuesText : null,
            'notes' => $notesText !== '' ? $notesText : null,
            'reporter_name' => $reporterText !== '' ? $reporterText : null,
            'raw_tokens_count' => $count,
        ];
    }

    private function isPlaceholderDash(string $text): bool
    {
        return in_array(trim($text), ['—', '–', '-', '−'], true);
    }

    private function parseIndonesianDate(string $text): ?string
    {
        $normalized = preg_replace('/\s+/', ' ', trim($text));
        if (! $normalized) {
            return null;
        }

        if (preg_match('/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/u', $normalized, $m)) {
            $day = (int) $m[1];
            $monthKey = mb_strtolower($m[2]);
            $year = (int) $m[3];
            $month = self::ID_MONTHS[$monthKey] ?? null;

            if ($month && checkdate($month, $day, $year)) {
                return sprintf('%04d-%02d-%02d', $year, $month, $day);
            }
        }

        try {
            return Carbon::parse($normalized)->format('Y-m-d');
        } catch (\Throwable) {
            return null;
        }
    }

    private function mapWeather(string $raw): string
    {
        $low = mb_strtolower(trim($raw));
        if (str_contains($low, 'deras') || str_contains($low, 'lebat')) {
            return 'hujan_deras';
        }
        if (str_contains($low, 'hujan')) {
            return 'hujan_ringan';
        }
        if (str_contains($low, 'mendung') || str_contains($low, 'berawan') || str_contains($low, 'awan')) {
            return 'berawan';
        }

        return 'cerah';
    }
}
