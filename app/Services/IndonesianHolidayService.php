<?php

namespace App\Services;

use Illuminate\Support\Carbon;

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
}
