<?php

namespace App\Console\Commands;

use App\Models\Attendance;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\File;

#[Signature('attendance:prune-site-visit-photos {--days=60 : Hapus file foto bukti site visit yang lebih lama dari N hari}')]
#[Description('Hapus file foto bukti Site Visit yang sudah melewati masa retensi (default 60 hari) untuk menjaga kapasitas storage tanpa menghapus riwayat absensi.')]
class PruneSiteVisitPhotos extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $days = max(7, (int) $this->option('days'));
        $cutoffDate = Carbon::today()->subDays($days);
        $baseDir = storage_path('app/private/site-visits');

        $expired = Attendance::query()
            ->whereDate('date', '<', $cutoffDate)
            ->whereNotNull('site_visit_photo_url')
            ->get(['id', 'date', 'site_visit_photo_url']);

        $deletedFiles = 0;
        $updatedRecords = 0;

        foreach ($expired as $attendance) {
            $filename = basename((string) parse_url((string) $attendance->site_visit_photo_url, PHP_URL_PATH));

            if ($filename !== '' && preg_match('/^[a-zA-Z0-9._-]+$/', $filename) && ! str_contains($filename, '..')) {
                $fullPath = $baseDir.DIRECTORY_SEPARATOR.$filename;
                if (is_file($fullPath) && @unlink($fullPath)) {
                    $deletedFiles++;
                }
            }

            $attendance->update(['site_visit_photo_url' => null]);
            $updatedRecords++;
        }

        // Also prune orphaned files in private/site-visits older than retention window
        if (File::isDirectory($baseDir)) {
            $activeFilenames = Attendance::query()
                ->whereNotNull('site_visit_photo_url')
                ->pluck('site_visit_photo_url')
                ->map(fn (string $url): string => basename((string) parse_url($url, PHP_URL_PATH)))
                ->flip();

            $cutoffTs = $cutoffDate->timestamp;
            foreach (File::files($baseDir) as $file) {
                $name = $file->getFilename();
                if (! $activeFilenames->has($name) && $file->getMTime() < $cutoffTs) {
                    if (@unlink($file->getPathname())) {
                        $deletedFiles++;
                    }
                }
            }
        }

        $this->info("Prune foto Site Visit (> {$days} hari): {$deletedFiles} file dihapus, {$updatedRecords} riwayat diperbarui.");

        return self::SUCCESS;
    }
}
