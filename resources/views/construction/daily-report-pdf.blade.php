<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Harian Proyek (LHP) — {{ $report->ref_no }}</title>
    <style>
        @page { margin: 14mm 14mm; }
        body { font-family: Helvetica, Arial, sans-serif; color: #1f2937; font-size: 9.8px; line-height: 1.45; }
        table { width: 100%; border-collapse: collapse; }
        .doc-title { font-size: 17px; font-weight: bold; letter-spacing: 0.8px; color: #0f1d36; text-align: right; }
        .doc-sub { font-size: 8.5px; font-weight: bold; letter-spacing: 0.6px; color: #c97a1a; text-align: right; margin-top: 2px; }
        .divider { border-top: 2px solid #0f1d36; margin: 10px 0 12px; }
        .section-title { font-size: 10px; font-weight: bold; color: #0f1d36; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 3px; margin: 12px 0 6px; }
        .meta-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 5px; padding: 9px 12px; }
        .meta-box td { padding: 2.5px 4px; font-size: 9.4px; }
        .meta-label { width: 112px; font-weight: bold; color: #334155; }
        .kpi-table td { width: 25%; border: 1px solid #cbd5e1; background: #ffffff; padding: 7px 9px; text-align: center; }
        .kpi-label { font-size: 8px; text-transform: uppercase; color: #64748b; font-weight: bold; }
        .kpi-value { font-size: 13px; font-weight: bold; color: #0f1d36; margin-top: 2px; }
        .data-table { border: 1px solid #cbd5e1; }
        .data-table th { background: #0f1d36; color: #ffffff; padding: 5px 6px; font-size: 8.7px; text-align: left; }
        .data-table td { padding: 5px 6px; border-top: 1px solid #e2e8f0; font-size: 9px; }
        .text-box { border: 1px solid #e2e8f0; background: #ffffff; padding: 8px 10px; border-radius: 4px; font-size: 9.5px; }
        .badge { display: inline-block; padding: 1.5px 6px; border-radius: 8px; font-size: 8px; font-weight: bold; background: #e2e8f0; color: #334155; }
        .badge-before { background: #fef3c7; color: #92400e; }
        .badge-after { background: #d1fae5; color: #065f46; }
        .badge-progress { background: #dbeafe; color: #1e40af; }
        .photo-cell { width: 50%; padding: 5px; vertical-align: top; }
        .photo-card { border: 1px solid #cbd5e1; border-radius: 5px; padding: 6px; text-align: center; }
        .photo-card img { max-width: 100%; max-height: 170px; height: auto; border-radius: 3px; }
    </style>
</head>
<body>
    @php
        $weatherLabels = \App\Models\ConstructionDailyReport::WEATHERS;
    @endphp
    <table>
        <tr>
            <td style="width: 40%; vertical-align: top;">
                @if ($logoDataUri)
                    <img src="{{ $logoDataUri }}" alt="RIM Projects" style="height: 40px; width: auto;">
                @else
                    <div style="font-size: 16px; font-weight: bold; color: #0f1d36;">RIM PROJECTS</div>
                @endif
            </td>
            <td style="width: 60%; vertical-align: top;">
                <div class="doc-title">LAPORAN HARIAN PROYEK (LHP)</div>
                <div class="doc-sub">
                    RIM KONSTRUKSI — {{ $report->ref_no }} &nbsp;·&nbsp;
                    <span class="badge {{ ($report->status ?? 'final') === 'final' ? 'badge-after' : 'badge-before' }}">
                        {{ strtoupper($report->status ?? 'final') }}
                    </span>
                </div>
            </td>
        </tr>
    </table>

    <div class="divider"></div>

    <div class="meta-box">
        <table>
            <tr>
                <td class="meta-label">PROYEK</td>
                <td style="width: 38%;">: <strong>{{ $project->name }}</strong> ({{ $project->resolvedProjectCode() }})</td>
                <td class="meta-label">TANGGAL LAPORAN</td>
                <td>: <strong>{{ $report->report_date->format('d M Y') }}</strong></td>
            </tr>
            <tr>
                <td class="meta-label">LOKASI</td>
                <td>: {{ $project->cleanLocation() ?? '-' }}</td>
                <td class="meta-label">CUACA PAGI / SORE</td>
                <td>: {{ $weatherLabels[$report->weather_morning] ?? $report->weather_morning }} / {{ $weatherLabels[$report->weather_afternoon] ?? $report->weather_afternoon }}</td>
            </tr>
            <tr>
                <td class="meta-label">PELAPOR</td>
                <td>: {{ $report->creator?->name ?? 'Admin Konstruksi' }}</td>
                <td class="meta-label">PROGRES FISIK</td>
                <td>: <strong>{{ $report->progress_percent !== null ? $report->progress_percent.'%' : ($project->progress_percent.'%') }}</strong></td>
            </tr>
        </table>
    </div>

    <div class="section-title">1. Ringkasan Otomatis Tenaga Kerja &amp; Belanja Hari Ini</div>
    <table class="kpi-table">
        <tr>
            <td>
                <div class="kpi-label">Kehadiran (H/S/I/A)</div>
                <div class="kpi-value" style="font-size: 11px;">
                    {{ $snapshot['attendance']['present_count'] + $snapshot['attendance']['half_day_count'] }}/{{ $snapshot['attendance']['sick_count'] ?? 0 }}/{{ $snapshot['attendance']['permit_count'] }}/{{ $snapshot['attendance']['absent_count'] }}
                </div>
            </td>
            <td>
                <div class="kpi-label">Total Lembur</div>
                <div class="kpi-value">{{ $snapshot['attendance']['total_overtime_hours'] }} Jam</div>
            </td>
            <td>
                <div class="kpi-label">Estimasi Upah Harian</div>
                <div class="kpi-value">Rp {{ number_format($snapshot['attendance']['total_wage'], 0, ',', '.') }}</div>
            </td>
            <td>
                <div class="kpi-label">Belanja Material</div>
                <div class="kpi-value">Rp {{ number_format($snapshot['purchases']['total_spend'], 0, ',', '.') }}</div>
            </td>
        </tr>
    </table>

    @if (! empty($snapshot['attendance']['by_role']))
        <p style="font-size: 8.8px; color: #475569; margin: 5px 0 0;">
            <strong>Komposisi Hadir:</strong>
            @foreach ($snapshot['attendance']['by_role'] as $idx => $r)
                {{ $r['role'] }}: {{ $r['count'] }} org{{ $idx < count($snapshot['attendance']['by_role']) - 1 ? ' · ' : '' }}
            @endforeach
        </p>
    @endif

    <div class="section-title">2. Uraian Pekerjaan Harian</div>
    <div class="text-box">{!! nl2br(e($report->work_summary)) !!}</div>

    @if (! empty($report->work_items))
        <table class="data-table" style="margin-top: 6px;">
            <thead>
                <tr>
                    <th style="width: 24px;">No</th>
                    <th>Item Pekerjaan</th>
                    <th style="width: 110px;">Area / Lokasi</th>
                    <th style="width: 85px;">Volume</th>
                    <th style="width: 72px;">Status</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($report->work_items as $idx => $wi)
                    <tr>
                        <td>{{ $idx + 1 }}</td>
                        <td>
                            <strong>{{ $wi['title'] ?? '-' }}</strong>
                            @if (! empty($wi['notes']))
                                <div style="font-size: 8px; color: #64748b;">{{ $wi['notes'] }}</div>
                            @endif
                        </td>
                        <td>{{ $wi['area'] ?? '-' }}</td>
                        <td>{{ $wi['volume'] ?? '-' }}</td>
                        <td>{{ ucfirst($wi['status'] ?? 'proses') }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    @if (! empty($snapshot['purchases']['items']))
        <div class="section-title">3. Material Masuk / Pembelian Hari Ini</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th>Material</th>
                    <th style="width: 75px;">Qty</th>
                    <th>Supplier</th>
                    <th style="width: 95px; text-align: right;">Nominal</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($snapshot['purchases']['items'] as $pi)
                    <tr>
                        <td>{{ $pi['material_name'] }}</td>
                        <td>{{ $pi['quantity'] }} {{ $pi['unit'] }}</td>
                        <td>{{ $pi['supplier_name'] }}</td>
                        <td style="text-align: right;">Rp {{ number_format((int) $pi['total_price'], 0, ',', '.') }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    @if ($report->issues || $report->tomorrow_plan)
        <div class="section-title">4. Kendala &amp; Rencana Besok</div>
        <table>
            <tr>
                <td style="width: 50%; padding-right: 6px; vertical-align: top;">
                    <div class="text-box">
                        <strong style="color: #b45309;">Kendala / Catatan Lapangan:</strong><br>
                        {!! nl2br(e($report->issues ?: 'Tidak ada kendala berarti.')) !!}
                    </div>
                </td>
                <td style="width: 50%; padding-left: 6px; vertical-align: top;">
                    <div class="text-box">
                        <strong style="color: #0f1d36;">Rencana Pekerjaan Besok:</strong><br>
                        {!! nl2br(e($report->tomorrow_plan ?: '-')) !!}
                    </div>
                </td>
            </tr>
        </table>
    @endif

    @if (! empty($embeddedPhotos))
        <div class="section-title">5. Dokumentasi Foto Lapangan</div>
        <table>
            @foreach (array_chunk($embeddedPhotos, 2) as $pair)
                <tr>
                    @foreach ($pair as $photo)
                        <td class="photo-cell">
                            <div class="photo-card">
                                @if ($photo['data_uri'])
                                    <img src="{{ $photo['data_uri'] }}" alt="{{ $photo['caption'] ?? 'Foto Lapangan' }}">
                                @endif
                                <div style="margin-top: 4px; text-align: left;">
                                    @php
                                        $badgeClass = match ($photo['type']) {
                                            'before' => 'badge-before',
                                            'after' => 'badge-after',
                                            default => 'badge-progress',
                                        };
                                        $badgeText = match ($photo['type']) {
                                            'before' => 'SEBELUM',
                                            'after' => 'SESUDAH',
                                            default => 'PROGRES',
                                        };
                                    @endphp
                                    <span class="badge {{ $badgeClass }}">{{ $badgeText }}</span>
                                    <span style="font-size: 8.5px; color: #334155;">{{ $photo['caption'] ?: '-' }}</span>
                                </div>
                            </div>
                        </td>
                    @endforeach
                    @if (count($pair) === 1)
                        <td class="photo-cell"></td>
                    @endif
                </tr>
            @endforeach
        </table>
    @endif
</body>
</html>
