<?php

namespace App\Services;

use App\Models\CalendarEvent;
use Carbon\CarbonPeriod;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;

class IndonesianHolidayService
{
    /**
     * Official Indonesian National Holidays & Cuti Bersama (SKB 3 Menteri) for 2025–2027.
     *
     * @var array<string, array{name: string, kind: 'national'|'cuti_bersama'}>
     */
    private const HOLIDAYS = [
        // 2025 — Libur Nasional
        '2025-01-01' => ['name' => 'Tahun Baru 2025 Masehi', 'kind' => 'national'],
        '2025-01-27' => ['name' => 'Isra Mikraj Nabi Muhammad SAW', 'kind' => 'national'],
        '2025-01-29' => ['name' => 'Tahun Baru Imlek 2576 Kongzili', 'kind' => 'national'],
        '2025-03-29' => ['name' => 'Hari Suci Nyepi Tahun Baru Saka 1947', 'kind' => 'national'],
        '2025-03-31' => ['name' => 'Hari Raya Idulfitri 1446 H', 'kind' => 'national'],
        '2025-04-01' => ['name' => 'Hari Raya Idulfitri 1446 H', 'kind' => 'national'],
        '2025-04-18' => ['name' => 'Wafat Yesus Kristus', 'kind' => 'national'],
        '2025-04-20' => ['name' => 'Kebangkitan Yesus Kristus (Paskah)', 'kind' => 'national'],
        '2025-05-01' => ['name' => 'Hari Buruh Internasional', 'kind' => 'national'],
        '2025-05-12' => ['name' => 'Hari Raya Waisak 2569 BE', 'kind' => 'national'],
        '2025-05-29' => ['name' => 'Kenaikan Yesus Kristus', 'kind' => 'national'],
        '2025-06-01' => ['name' => 'Hari Lahir Pancasila', 'kind' => 'national'],
        '2025-06-06' => ['name' => 'Hari Raya Iduladha 1446 H', 'kind' => 'national'],
        '2025-06-27' => ['name' => 'Tahun Baru Islam 1447 H', 'kind' => 'national'],
        '2025-08-17' => ['name' => 'Hari Kemerdekaan Republik Indonesia', 'kind' => 'national'],
        '2025-09-05' => ['name' => 'Maulid Nabi Muhammad SAW', 'kind' => 'national'],
        '2025-12-25' => ['name' => 'Hari Raya Natal', 'kind' => 'national'],
        // 2025 — Cuti Bersama
        '2025-01-28' => ['name' => 'Cuti Bersama Tahun Baru Imlek', 'kind' => 'cuti_bersama'],
        '2025-03-28' => ['name' => 'Cuti Bersama Hari Suci Nyepi', 'kind' => 'cuti_bersama'],
        '2025-04-02' => ['name' => 'Cuti Bersama Idulfitri 1446 H', 'kind' => 'cuti_bersama'],
        '2025-04-03' => ['name' => 'Cuti Bersama Idulfitri 1446 H', 'kind' => 'cuti_bersama'],
        '2025-04-04' => ['name' => 'Cuti Bersama Idulfitri 1446 H', 'kind' => 'cuti_bersama'],
        '2025-04-07' => ['name' => 'Cuti Bersama Idulfitri 1446 H', 'kind' => 'cuti_bersama'],
        '2025-05-13' => ['name' => 'Cuti Bersama Hari Raya Waisak', 'kind' => 'cuti_bersama'],
        '2025-05-30' => ['name' => 'Cuti Bersama Kenaikan Yesus Kristus', 'kind' => 'cuti_bersama'],
        '2025-06-09' => ['name' => 'Cuti Bersama Iduladha 1446 H', 'kind' => 'cuti_bersama'],
        '2025-12-26' => ['name' => 'Cuti Bersama Hari Raya Natal', 'kind' => 'cuti_bersama'],

        // 2026 — Libur Nasional (SKB 3 Menteri)
        '2026-01-01' => ['name' => 'Tahun Baru 2026 Masehi', 'kind' => 'national'],
        '2026-01-16' => ['name' => 'Isra Mikraj Nabi Muhammad SAW', 'kind' => 'national'],
        '2026-02-17' => ['name' => 'Tahun Baru Imlek 2577 Kongzili', 'kind' => 'national'],
        '2026-03-19' => ['name' => 'Hari Suci Nyepi Tahun Baru Saka 1948', 'kind' => 'national'],
        '2026-03-21' => ['name' => 'Hari Raya Idulfitri 1447 H', 'kind' => 'national'],
        '2026-03-22' => ['name' => 'Hari Raya Idulfitri 1447 H', 'kind' => 'national'],
        '2026-04-03' => ['name' => 'Wafat Yesus Kristus (Jumat Agung)', 'kind' => 'national'],
        '2026-04-05' => ['name' => 'Kebangkitan Yesus Kristus (Paskah)', 'kind' => 'national'],
        '2026-05-01' => ['name' => 'Hari Buruh Internasional', 'kind' => 'national'],
        '2026-05-14' => ['name' => 'Kenaikan Yesus Kristus', 'kind' => 'national'],
        '2026-05-27' => ['name' => 'Hari Raya Iduladha 1447 H', 'kind' => 'national'],
        '2026-05-31' => ['name' => 'Hari Raya Waisak 2570 BE', 'kind' => 'national'],
        '2026-06-01' => ['name' => 'Hari Lahir Pancasila', 'kind' => 'national'],
        '2026-06-16' => ['name' => 'Tahun Baru Islam 1448 H', 'kind' => 'national'],
        '2026-08-17' => ['name' => 'Hari Kemerdekaan Republik Indonesia', 'kind' => 'national'],
        '2026-08-25' => ['name' => 'Maulid Nabi Muhammad SAW', 'kind' => 'national'],
        '2026-12-25' => ['name' => 'Hari Raya Natal', 'kind' => 'national'],
        // 2026 — Cuti Bersama (SKB 3 Menteri)
        '2026-02-16' => ['name' => 'Cuti Bersama Tahun Baru Imlek', 'kind' => 'cuti_bersama'],
        '2026-03-18' => ['name' => 'Cuti Bersama Hari Suci Nyepi', 'kind' => 'cuti_bersama'],
        '2026-03-20' => ['name' => 'Cuti Bersama Idulfitri 1447 H', 'kind' => 'cuti_bersama'],
        '2026-03-23' => ['name' => 'Cuti Bersama Idulfitri 1447 H', 'kind' => 'cuti_bersama'],
        '2026-03-24' => ['name' => 'Cuti Bersama Idulfitri 1447 H', 'kind' => 'cuti_bersama'],
        '2026-05-15' => ['name' => 'Cuti Bersama Kenaikan Yesus Kristus', 'kind' => 'cuti_bersama'],
        '2026-05-28' => ['name' => 'Cuti Bersama Iduladha 1447 H', 'kind' => 'cuti_bersama'],
        '2026-12-24' => ['name' => 'Cuti Bersama Hari Raya Natal', 'kind' => 'cuti_bersama'],

        // 2027 — Libur Nasional (SKB 3 Menteri)
        '2027-01-01' => ['name' => 'Tahun Baru 2027 Masehi', 'kind' => 'national'],
        '2027-01-05' => ['name' => 'Isra Mikraj Nabi Muhammad SAW 1448 H', 'kind' => 'national'],
        '2027-02-06' => ['name' => 'Tahun Baru Imlek 2578 Kongzili', 'kind' => 'national'],
        '2027-03-08' => ['name' => 'Hari Suci Nyepi Tahun Baru Saka 1949', 'kind' => 'national'],
        '2027-03-10' => ['name' => 'Hari Raya Idulfitri 1448 H', 'kind' => 'national'],
        '2027-03-11' => ['name' => 'Hari Raya Idulfitri 1448 H', 'kind' => 'national'],
        '2027-03-26' => ['name' => 'Wafat Yesus Kristus', 'kind' => 'national'],
        '2027-03-28' => ['name' => 'Kebangkitan Yesus Kristus (Paskah)', 'kind' => 'national'],
        '2027-05-01' => ['name' => 'Hari Buruh Internasional', 'kind' => 'national'],
        '2027-05-06' => ['name' => 'Kenaikan Yesus Kristus', 'kind' => 'national'],
        '2027-05-17' => ['name' => 'Hari Raya Iduladha 1448 H', 'kind' => 'national'],
        '2027-05-20' => ['name' => 'Hari Raya Waisak 2571 BE', 'kind' => 'national'],
        '2027-06-01' => ['name' => 'Hari Lahir Pancasila', 'kind' => 'national'],
        '2027-06-06' => ['name' => 'Tahun Baru Islam 1449 H', 'kind' => 'national'],
        '2027-08-15' => ['name' => 'Maulid Nabi Muhammad SAW 1449 H', 'kind' => 'national'],
        '2027-08-17' => ['name' => 'Hari Kemerdekaan Republik Indonesia', 'kind' => 'national'],
        '2027-12-25' => ['name' => 'Hari Raya Natal', 'kind' => 'national'],
        '2027-12-26' => ['name' => 'Isra Mikraj Nabi Muhammad SAW 1449 H', 'kind' => 'national'],
        // 2027 — Cuti Bersama (SKB 3 Menteri)
        '2027-02-05' => ['name' => 'Cuti Bersama Tahun Baru Imlek', 'kind' => 'cuti_bersama'],
        '2027-03-09' => ['name' => 'Cuti Bersama Idulfitri 1448 H', 'kind' => 'cuti_bersama'],
        '2027-03-12' => ['name' => 'Cuti Bersama Idulfitri 1448 H', 'kind' => 'cuti_bersama'],
        '2027-03-15' => ['name' => 'Cuti Bersama Idulfitri 1448 H', 'kind' => 'cuti_bersama'],
        '2027-03-25' => ['name' => 'Cuti Bersama Wafat Yesus Kristus', 'kind' => 'cuti_bersama'],
        '2027-05-18' => ['name' => 'Cuti Bersama Iduladha 1448 H', 'kind' => 'cuti_bersama'],
        '2027-05-19' => ['name' => 'Cuti Bersama Hari Raya Waisak', 'kind' => 'cuti_bersama'],
        '2027-12-24' => ['name' => 'Cuti Bersama Hari Raya Natal', 'kind' => 'cuti_bersama'],
    ];

    /**
     * Fixed annual national holidays (fallback for years beyond 2027).
     *
     * @var array<string, string>
     */
    private const FIXED_ANNUAL = [
        '01-01' => 'Tahun Baru Masehi',
        '05-01' => 'Hari Buruh Internasional',
        '06-01' => 'Hari Lahir Pancasila',
        '08-17' => 'Hari Kemerdekaan Republik Indonesia',
        '12-25' => 'Hari Raya Natal',
    ];

    /**
     * Get all Indonesian national holidays & cuti bersama falling within [$rangeStart, $rangeEnd].
     *
     * @return list<array{date: string, name: string, kind: 'national'|'cuti_bersama'}>
     */
    public static function forRange(Carbon $rangeStart, Carbon $rangeEnd): array
    {
        $startStr = $rangeStart->toDateString();
        $endStr = $rangeEnd->toDateString();
        $results = [];

        foreach (self::HOLIDAYS as $date => $info) {
            if ($date >= $startStr && $date <= $endStr) {
                $results[$date] = [
                    'date' => $date,
                    'name' => $info['name'],
                    'kind' => $info['kind'],
                ];
            }
        }

        // Fixed annual fallback for years outside 2025–2027
        for ($yr = $rangeStart->year; $yr <= $rangeEnd->year; $yr++) {
            if ($yr >= 2025 && $yr <= 2027) {
                continue;
            }
            foreach (self::FIXED_ANNUAL as $md => $label) {
                $date = sprintf('%04d-%s', $yr, $md);
                if ($date >= $startStr && $date <= $endStr && ! isset($results[$date])) {
                    $results[$date] = [
                        'date' => $date,
                        'name' => $label,
                        'kind' => 'national',
                    ];
                }
            }
        }

        ksort($results);

        return array_values($results);
    }

    /**
     * Resolve an official Indonesian National Holiday ("Libur Nasional" only, excluding Cuti Bersama)
     * for the given date.
     *
     * @return array{date: string, name: string, kind: 'national', source_label: string}|null
     */
    public static function nationalHolidayForDate(Carbon $date): ?array
    {
        $dateStr = $date->toDateString();

        if (isset(self::HOLIDAYS[$dateStr])) {
            $info = self::HOLIDAYS[$dateStr];
            if ($info['kind'] === 'national') {
                return [
                    'date' => $dateStr,
                    'name' => $info['name'],
                    'kind' => 'national',
                    'source_label' => 'Libur Nasional',
                ];
            }

            return null;
        }

        if ($date->year < 2025 || $date->year > 2027) {
            $md = $date->format('m-d');
            if (isset(self::FIXED_ANNUAL[$md])) {
                return [
                    'date' => $dateStr,
                    'name' => self::FIXED_ANNUAL[$md],
                    'kind' => 'national',
                    'source_label' => 'Libur Nasional',
                ];
            }
        }

        return null;
    }

    /**
     * Resolve a custom Studio Holiday ("Libur Studio") created in the Calendar for the given date.
     *
     * @return array{date: string, name: string, kind: 'studio', source_label: string, event_id: int}|null
     */
    public static function studioHolidayForDate(Carbon $date): ?array
    {
        if (! Schema::hasTable('calendar_events')) {
            return null;
        }

        $dayStart = $date->copy()->startOfDay();
        $dayEnd = $date->copy()->endOfDay();

        $event = CalendarEvent::query()
            ->where('type', 'holiday')
            ->where('start_at', '<=', $dayEnd)
            ->where('end_at', '>=', $dayStart)
            ->orderBy('id')
            ->first(['id', 'title']);

        if (! $event) {
            return null;
        }

        return [
            'date' => $date->toDateString(),
            'name' => $event->title,
            'kind' => 'studio',
            'source_label' => 'Libur Studio (Kalender)',
            'event_id' => $event->id,
        ];
    }

    /**
     * Resolve an attendance-locking holiday for the given date:
     * National Holidays (excluding Cuti Bersama) or Calendar "Libur Studio" events.
     *
     * @return array{date: string, name: string, kind: 'national'|'studio', source_label: string, event_id?: int}|null
     */
    public static function attendanceHolidayForDate(Carbon $date): ?array
    {
        return self::nationalHolidayForDate($date) ?? self::studioHolidayForDate($date);
    }

    /**
     * Determine whether attendance is locked by a National Holiday or Calendar Studio Holiday.
     */
    public static function isAttendanceHoliday(Carbon $date): bool
    {
        return self::attendanceHolidayForDate($date) !== null;
    }

    /**
     * Map all attendance-locking holiday dates (Y-m-d) within [$rangeStart, $rangeEnd] in one query.
     *
     * @return array<string, array{date: string, name: string, kind: 'national'|'studio', source_label: string, event_id?: int}>
     */
    public static function attendanceHolidaysInRange(Carbon $rangeStart, Carbon $rangeEnd): array
    {
        $map = [];

        foreach (self::forRange($rangeStart, $rangeEnd) as $h) {
            if ($h['kind'] === 'national') {
                $map[$h['date']] = [
                    'date' => $h['date'],
                    'name' => $h['name'],
                    'kind' => 'national',
                    'source_label' => 'Libur Nasional',
                ];
            }
        }

        if (Schema::hasTable('calendar_events')) {
            $studioHolidays = CalendarEvent::query()
                ->where('type', 'holiday')
                ->where('start_at', '<=', $rangeEnd->copy()->endOfDay())
                ->where('end_at', '>=', $rangeStart->copy()->startOfDay())
                ->orderBy('id')
                ->get(['id', 'title', 'start_at', 'end_at']);

            foreach ($studioHolidays as $event) {
                $evStart = $event->start_at->copy()->startOfDay()->max($rangeStart->copy()->startOfDay());
                $evEnd = $event->end_at->copy()->startOfDay()->min($rangeEnd->copy()->startOfDay());

                foreach (CarbonPeriod::create($evStart, $evEnd) as $day) {
                    $dateStr = Carbon::instance($day)->toDateString();
                    if (! isset($map[$dateStr])) {
                        $map[$dateStr] = [
                            'date' => $dateStr,
                            'name' => $event->title,
                            'kind' => 'studio',
                            'source_label' => 'Libur Dadakan / Studio',
                            'event_id' => $event->id,
                        ];
                    }
                }
            }
        }

        ksort($map);

        return $map;
    }
}
