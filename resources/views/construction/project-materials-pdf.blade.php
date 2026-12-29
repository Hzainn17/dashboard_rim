<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rekap Material {{ $projectCode }} — {{ $project->name }}</title>
    <style>
        @page {
            margin: 14mm 15mm 18mm 15mm;
        }
        * {
            box-sizing: border-box;
        }
        body {
            font-family: DejaVu Sans, Helvetica, Arial, sans-serif;
            font-size: 8.5px;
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
        .header-table td {
            vertical-align: middle;
        }
        .brand-wrap {
            width: 100%;
            border-collapse: collapse;
        }
        .brand-logo {
            width: 52px;
            padding-right: 10px;
        }
        .brand-logo img {
            height: 28px;
            width: auto;
        }
        .brand-name {
            font-size: 11px;
            font-weight: bold;
            color: #0f172a;
            letter-spacing: 0.3px;
        }
        .brand-address {
            font-size: 7.4px;
            color: #64748b;
            margin-top: 1px;
        }
        .brand-phone {
            text-align: right;
            font-size: 7.8px;
            color: #334155;
            white-space: nowrap;
        }
        .doc-title {
            font-size: 12px;
            font-weight: bold;
            color: #0f172a;
            margin: 8px 0 3px;
        }
        .doc-meta {
            font-size: 7.5px;
            color: #64748b;
            margin: 0 0 10px;
        }
        .data-table {
            width: 100%;
            border-collapse: collapse;
        }
        .data-table thead {
            display: table-header-group;
        }
        .data-table tr {
            page-break-inside: avoid;
        }
        .data-table th {
            background: #f1f5f9;
            color: #475569;
            font-size: 6.9px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.45px;
            padding: 6px 6px;
            border-top: 1px solid #e2e8f0;
            border-bottom: 1px solid #cbd5e1;
            text-align: left;
        }
        .data-table td {
            padding: 6px 6px;
            border-bottom: 0.6px solid #e2e8f0;
            font-size: 7.8px;
            color: #1e293b;
            vertical-align: top;
        }
        .text-right {
            text-align: right !important;
        }
        .text-center {
            text-align: center !important;
        }
        .font-mono {
            font-family: DejaVu Sans Mono, monospace;
            font-size: 7.2px;
            color: #475569;
        }
        .font-bold {
            font-weight: bold;
            color: #0f172a;
        }
        .nowrap {
            white-space: nowrap;
        }
        .total-row td {
            background: #f8fafc;
            border-top: 1.5px solid #cbd5e1;
            border-bottom: 1.5px solid #cbd5e1;
            font-weight: bold;
            color: #0f172a;
            padding: 7px 6px;
            font-size: 8.1px;
        }
        .empty-state {
            text-align: center;
            color: #94a3b8;
            padding: 24px;
            font-size: 8.5px;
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
        <span>Rekap Material {{ $projectCode }} &middot; {{ $project->name }}</span>
    </div>

    <table class="header-table">
        <tr>
            <td>
                <table class="brand-wrap">
                    <tr>
                        @if ($logoDataUri)
                            <td class="brand-logo">
                                <img src="{{ $logoDataUri }}" alt="RIM Projects">
                            </td>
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

    <div class="doc-title">Rekap Material {{ $projectCode }} &middot; {{ $project->name }}</div>
    @if ($categoryFilter || $searchFilter)
        <div class="doc-meta">
            Filter aktif:
            @if ($categoryFilter)
                Kategori <strong>{{ $categoryFilter }}</strong>
            @endif
            @if ($categoryFilter && $searchFilter)
                &middot;
            @endif
            @if ($searchFilter)
                Pencarian &ldquo;<strong>{{ $searchFilter }}</strong>&rdquo;
            @endif
            &middot; {{ count($items) }} item
        </div>
    @endif

    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 9%;">KODE</th>
                <th style="width: 24%;">MATERIAL</th>
                <th style="width: 15%;">KATEGORI</th>
                <th style="width: 11%;" class="text-center">TGL BELI</th>
                <th style="width: 8%;" class="text-right">VOLUME</th>
                <th style="width: 8%;">SATUAN</th>
                <th style="width: 12%;" class="text-right">HARGA RATA-RATA</th>
                <th style="width: 13%;" class="text-right">TOTAL NILAI</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($items as $it)
                @php
                    $qty = (float) ($it['total_quantity'] ?? 0);
                    $qtyDisplay = fmod($qty, 1.0) === 0.0
                        ? number_format($qty, 0, ',', '.')
                        : rtrim(rtrim(number_format($qty, 2, ',', '.'), '0'), ',');
                @endphp
                <tr>
                    <td class="font-mono nowrap">{{ $it['code'] ?? 'CUSTOM' }}</td>
                    <td style="font-weight: 600; color: #0f172a;">{{ $it['name'] ?? '-' }}</td>
                    <td style="color: #475569;">{{ $it['category'] ?? 'Lainnya' }}</td>
                    <td class="text-center nowrap" style="color: #64748b;">{{ $it['last_purchase_date_formatted'] ?? '—' }}</td>
                    <td class="text-right nowrap">{{ $qtyDisplay }}</td>
                    <td class="nowrap" style="color: #475569;">{{ $it['unit'] ?? '-' }}</td>
                    <td class="text-right font-bold nowrap">Rp {{ number_format((int) ($it['avg_unit_price'] ?? 0), 0, ',', '.') }}</td>
                    <td class="text-right font-bold nowrap">Rp {{ number_format((int) ($it['total_value'] ?? 0), 0, ',', '.') }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="8" class="empty-state">Tidak ada data material yang sesuai filter.</td>
                </tr>
            @endforelse
            @if (count($items) > 0)
                @php
                    $totalVolDisplay = fmod((float) $totalVolume, 1.0) === 0.0
                        ? number_format((float) $totalVolume, 0, ',', '.')
                        : rtrim(rtrim(number_format((float) $totalVolume, 2, ',', '.'), '0'), ',');
                @endphp
                <tr class="total-row">
                    <td colspan="4">Total Keseluruhan ({{ count($items) }} Item)</td>
                    <td class="text-right nowrap">{{ $totalVolDisplay }}</td>
                    <td colspan="2"></td>
                    <td class="text-right nowrap">Rp {{ number_format((int) $totalValue, 0, ',', '.') }}</td>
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
