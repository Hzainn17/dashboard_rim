<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rekap Absensi {{ $projectCode }} — {{ $project->name }}</title>
    <style>
        @page { margin: 14mm 15mm 18mm 15mm; }
        * { box-sizing: border-box; }
        body {
            font-family: DejaVu Sans, Helvetica, Arial, sans-serif;
            font-size: 8.2px;
            color: #1e293b;
            line-height: 1.38;
            margin: 0;
            padding: 0;
        }
        .header-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
            padding-bottom: 8px;
            border-bottom: 1px solid #e2e8f0;
        }
        .header-table td { vertical-align: middle; }
        .brand-logo { width: 52px; padding-right: 10px; }
        .brand-logo img { height: 28px; width: auto; }
        .brand-name { font-size: 11px; font-weight: bold; color: #0f172a; letter-spacing: 0.3px; }
        .brand-address { font-size: 7.4px; color: #64748b; margin-top: 1px; }
        .brand-phone { text-align: right; font-size: 7.8px; color: #334155; white-space: nowrap; }
        .doc-title { font-size: 12px; font-weight: bold; color: #0f172a; margin: 8px 0 2px; }
        .doc-meta { font-size: 7.6px; color: #64748b; margin: 0 0 10px; }
        .summary-table { width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px 10px; }
        .summary-box {
            border: 1px solid #e2e8f0;
            background: #f8fafc;
            border-radius: 5px;
            padding: 5px 8px;
            text-align: center;
        }
        .summary-label { font-size: 6.4px; color: #64748b; text-transform: uppercase; letter-spacing: 0.4px; font-weight: bold; }
        .summary-value { font-size: 10px; color: #0f172a; font-weight: bold; margin-top: 2px; }
        .data-table { width: 100%; border-collapse: collapse; }
        .data-table thead { display: table-header-group; }
        .data-table tr { page-break-inside: avoid; }
        .data-table th {
            background: #f1f5f9;
            color: #475569;
            font-size: 6.8px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            padding: 6px 6px;
            border-top: 1px solid #e2e8f0;
            border-bottom: 1px solid #cbd5e1;
            text-align: left;
        }
        .data-table td {
            padding: 5.5px 6px;
            border-bottom: 0.6px solid #e2e8f0;
            font-size: 7.6px;
            color: #1e293b;
            vertical-align: top;
        }
        .text-right { text-align: right !important; }
        .text-center { text-align: center !important; }
        .nowrap { white-space: nowrap; }
        .font-bold { font-weight: bold; color: #0f172a; }
        .total-row td {
            background: #f8fafc;
            border-top: 1.5px solid #cbd5e1;
            border-bottom: 1.5px solid #cbd5e1;
            font-weight: bold;
            color: #0f172a;
            padding: 7px 6px;
            font-size: 8px;
        }
        .footer-line {
            position: fixed;
            bottom: -10mm;
            left: 0;
            right: 0;
            border-top: 0.7px solid #e2e8f0;
            padding-top: 4px;
            font-size: 6.8px;
            color: #94a3b8;
        }
    </style>
</head>
<body>
    <div class="footer-line">
        <span>Rekap Absensi Pekerja {{ $projectCode }} &middot; {{ $project->name }}</span>
    </div>

    <table class="header-table">
        <tr>
            <td>
                <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                        @if ($logoDataUri)
                            <td class="brand-logo"><img src="{{ $logoDataUri }}" alt="RIM Projects"></td>
                        @endif
                        <td>
                            <div class="brand-name">RIM PROJECTS</div>
                            <div class="brand-address">Jl. Edelweiss II Blok D2-04, Komplek Permata Biru, Kel. Cinunuk, Kec. Cileunyi, Kab. Bandung</div>
                        </td>
                    </tr>
                </table>
            </td>
            <td class="brand-phone">082118570531</td>
        </tr>
    </table>

    <div class="doc-title">Rekap Absensi Pekerja {{ $projectCode }} &middot; {{ $project->name }}</div>
    <div class="doc-meta">
        Periode:
        <strong>{{ $from ?: 'Awal' }}</strong> s/d <strong>{{ $to ?: 'Terakhir' }}</strong>
        &middot; {{ $rows->count() }} catatan absensi
    </div>

    <table class="summary-table">
        <tr>
            <td class="summary-box"><div class="summary-label">Hadir</div><div class="summary-value" style="color: #059669;">{{ $totals['present'] }}</div></td>
            <td class="summary-box"><div class="summary-label">1/2 Hari</div><div class="summary-value" style="color: #0284c7;">{{ $totals['half_day'] }}</div></td>
            <td class="summary-box"><div class="summary-label">Sakit</div><div class="summary-value" style="color: #7c3aed;">{{ $totals['sick'] }}</div></td>
            <td class="summary-box"><div class="summary-label">Izin</div><div class="summary-value" style="color: #d97706;">{{ $totals['permit'] }}</div></td>
            <td class="summary-box"><div class="summary-label">Alpa</div><div class="summary-value" style="color: #dc2626;">{{ $totals['absent'] }}</div></td>
            <td class="summary-box"><div class="summary-label">Lembur</div><div class="summary-value">{{ $totals['overtime_hours'] }} jam</div></td>
            <td class="summary-box"><div class="summary-label">Total Upah</div><div class="summary-value" style="color: #0f3278;">Rp {{ number_format((int) $totals['total_wage'], 0, ',', '.') }}</div></td>
        </tr>
    </table>

    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 12%;">TANGGAL</th>
                <th style="width: 24%;">PEKERJA</th>
                <th style="width: 12%;" class="text-center">STATUS</th>
                <th style="width: 13%;" class="text-center">MASUK - PULANG</th>
                <th style="width: 9%;" class="text-right">LEMBUR</th>
                <th style="width: 13%;" class="text-right">POTONGAN</th>
                <th style="width: 17%;" class="text-right">TOTAL UPAH</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($rows as $row)
                @php
                    $statusLabel = \App\Models\ConstructionWorkerAttendance::STATUSES[$row->status] ?? $row->status;
                    $timeStr = ($row->clock_in || $row->clock_out)
                        ? (($row->clock_in ?: '--:--').' - '.($row->clock_out ?: '--:--'))
                        : '—';
                @endphp
                <tr>
                    <td class="nowrap">{{ $row->attendance_date->format('d M Y') }}</td>
                    <td>
                        <strong>{{ $row->worker?->name ?? '-' }}</strong>
                        @if ($row->worker?->code)
                            <span style="color: #94a3b8; font-size: 6.8px;">({{ $row->worker->code }})</span>
                        @endif
                    </td>
                    <td class="text-center nowrap">{{ $statusLabel }}</td>
                    <td class="text-center nowrap" style="color: #475569;">{{ $timeStr }}</td>
                    <td class="text-right nowrap">{{ (float) $row->overtime_hours }}j</td>
                    <td class="text-right nowrap" style="color: {{ (int) $row->deduction_amount > 0 ? '#dc2626' : '#64748b' }};">
                        {{ (int) $row->deduction_amount > 0 ? '-Rp '.number_format((int) $row->deduction_amount, 0, ',', '.') : 'Rp 0' }}
                    </td>
                    <td class="text-right font-bold nowrap">Rp {{ number_format((int) $row->total_wage, 0, ',', '.') }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="7" class="text-center" style="padding: 24px; color: #94a3b8;">
                        Tidak ada data absensi pada rentang tanggal yang dipilih.
                    </td>
                </tr>
            @endforelse
            @if ($rows->count() > 0)
                <tr class="total-row">
                    <td colspan="4">Total Keseluruhan ({{ $rows->count() }} catatan)</td>
                    <td class="text-right nowrap">{{ $totals['overtime_hours'] }}j</td>
                    <td class="text-right nowrap" style="color: #dc2626;">
                        {{ (int) $totals['deduction_amount'] > 0 ? '-Rp '.number_format((int) $totals['deduction_amount'], 0, ',', '.') : 'Rp 0' }}
                    </td>
                    <td class="text-right nowrap">Rp {{ number_format((int) $totals['total_wage'], 0, ',', '.') }}</td>
                </tr>
            @endif
        </tbody>
    </table>

    <script type="text/php">
        if (isset($pdf)) {
            $font = $fontMetrics->get_font('DejaVu Sans', 'normal');
            if (! $font) {
                $font = $fontMetrics->get_font('Helvetica', 'normal');
            }
            $text = 'Halaman {PAGE_NUM} dari {PAGE_COUNT}';
            $size = 6.8;
            $width = $fontMetrics->get_text_width($text, $font, $size);
            $x = $pdf->get_width() - 42 - $width + 22;
            $y = $pdf->get_height() - 28;
            $pdf->page_text($x, $y, $text, $font, $size, [0.58, 0.64, 0.72]);
        }
    </script>
</body>
</html>
