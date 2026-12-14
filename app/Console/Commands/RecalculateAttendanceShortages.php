<?php

namespace App\Console\Commands;

use App\Models\Attendance;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('attendance:recalculate-shortages')]
#[Description('Hitung ulang durasi & kekurangan jam presensi lama menggunakan presisi menit (HH:MM) agar data yang terkena bug selisih detik diperbaiki.')]
class RecalculateAttendanceShortages extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $summary = self::recalculate();

        $this->info(
            "Selesai memperbaiki {$summary['updated']} data presensi ({$summary['restored_hadir']} kembali berstatus Hadir / Site Visit penuh).",
        );

        return self::SUCCESS;
    }

    /**
     * Recalculate minute-precision durations for historical attendances with shortage_minutes > 0 or status = kurang_jam.
     *
     * @return array{updated: int, restored_hadir: int}
     */
    public static function recalculate(): array
    {
        $updated = 0;
        $restoredHadir = 0;

        $records = Attendance::query()
            ->with('user.employee')
            ->whereNotNull('check_in_at')
            ->whereNotNull('check_out_at')
            ->where('is_weekend', false)
            ->whereNotIn('status', ['izin', 'sakit', 'cuti', 'alpha', 'ganti_hari'])
            ->where(function ($q): void {
                $q->where('status', 'kurang_jam')
                    ->orWhere('shortage_minutes', '>', 0);
            })
            ->get();

        foreach ($records as $attendance) {
            $isExcusedLate = Attendance::hasExcusedLatePermit($attendance->user_id, $attendance->date);
            $effectiveStart = Attendance::effectiveWorkStart($attendance->check_in_at, $isExcusedLate)->startOfMinute();
            $effectiveEnd = $attendance->check_out_at->copy()->startOfMinute();
            $recalculatedMinutes = $effectiveEnd->lte($effectiveStart)
                ? 0
                : max(1, (int) $effectiveStart->diffInMinutes($effectiveEnd));

            $targetMinutes = $attendance->target_work_minutes ?: ($attendance->user?->dailyTargetWorkMinutes($attendance->date) ?? 540);
            $newShortage = max(0, $targetMinutes - $recalculatedMinutes);

            if ($newShortage >= (int) $attendance->shortage_minutes && ! ($attendance->status === 'kurang_jam' && $newShortage === 0)) {
                continue;
            }

            $newStatus = $attendance->status;
            if ($newShortage === 0 && $attendance->status === 'kurang_jam') {
                $newStatus = $attendance->mode === 'site_visit' ? 'site_visit' : 'hadir';
                $restoredHadir++;
            }

            $attendance->update([
                'actual_work_minutes' => max((int) ($attendance->actual_work_minutes ?? 0), $recalculatedMinutes),
                'shortage_minutes' => $newShortage,
                'status' => $newStatus,
            ]);
            $updated++;
        }

        return [
            'updated' => $updated,
            'restored_hadir' => $restoredHadir,
        ];
    }
}
