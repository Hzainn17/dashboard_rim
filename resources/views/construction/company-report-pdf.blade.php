<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>{{ $table['title'] }} — RIM Konstruksi</title>
    <style>
        @page {
            margin: 14mm 14mm 18mm 14mm;
        }
        * {
            box-sizing: border-box;
        }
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
            border-bottom: 1.5px solid #0f172a;
        }
        .header-table td {
            vertical-align: middle;
        }
        .brand-logo {
            width: 48px;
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
        .brand-sub {
            font-size: 7.2px;
            color: #64748b;
            margin-top: 1px;
        }
        .meta-right {
            text-align: right;
            font-size: 7.4px;
            color: #475569;
        }
        .doc-title {
            font-size: 12.5px;
            font-weight: bold;
            color: #0f172a;
            margin: 8px 0 2px;
            letter-spacing: 0.3px;
        }
        .doc-subtitle {
            font-size: 7.8px;
            color: #64748b;
            margin: 0 0 8px;
        }
        .filter-pill {
            display: inline-block;
            background: #f1f5f9;
            border: 0.6px solid #cbd5e1;
            border-radius: 4px;
            padding: 2px 7px;
            font-size: 7.2px;
            color: #334155;
            margin-right: 6px;
            margin-bottom: 10px;
        }
        .kpi-table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 6px 0;
            margin: 0 -6px 12px -6px;
        }
        .kpi-cell {
            width: 25%;
            background: #f8fafc;
            border: 0.7px solid #e2e8f0;
            border-radius: 6px;
            padding: 7px 9px;
            vertical-align: top;
        }
        .kpi-label {
            font-size: 6.7px;
            font-weight: bold;
            text-transform: uppercase;
            color: #64748b;
            letter-spacing: 0.4px;
        }
        .kpi-value {
            font-size: 10px;
            font-weight: bold;
            color: #0f172a;
            margin-top: 3px;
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
            background: #0f172a;
            color: #f8fafc;
            font-size: 6.8px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            padding: 6px 6px;
            text-align: left;
        }
        .data-table td {
            padding: 5.5px 6px;
            border-bottom: 0.5px solid #e2e8f0;
            font-size: 7.6px;
            color: #1e293b;
            vertical-align: top;
        }
        .data-table tbody tr:nth-child(even) td {
            background: #fafbfc;
        }
        .totals-row td {
            background: #f1f5f9 !important;
            border-top: 1px solid #94a3b8;
            border-bottom: 1.2px solid #0f172a;
            font-weight: bold;
            color: #0f172a;
        }
        .text-left { text-align: left; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .empty-box {
            padding: 18px;
            text-align: center;
            color: #94a3b8;
            font-style: italic;
        }
        .sign-wrap {
            width: 100%;
            margin-top: 22px;
            page-break-inside: avoid;
        }
        .sign-box {
            width: 210px;
            margin-left: auto;
            text-align: center;
        }
        .sign-date {
            font-size: 7.6px;
            color: #475569;
            margin-bottom: 4px;
        }
        .sign-role {
            font-size: 7.6px;
            font-weight: bold;
            color: #0f172a;
        }
        .sign-visual {
            position: relative;
            height: 62px;
            margin: 2px auto;
            width: 170px;
        }
        .stamp-img {
            position: absolute;
            left: 14px;
            top: 2px;
            height: 54px;
            opacity: 0.72;
        }
        .sig-img {
            position: absolute;
            left: 40px;
            top: 6px;
            height: 50px;
        }
        .sign-name {
            font-size: 8.2px;
            font-weight: bold;
            color: #0f172a;
            border-top: 0.8px solid #334155;
            padding-top: 3px;
            display: inline-block;
            min-width: 150px;
        }
        .sign-title {
            font-size: 7px;
            color: #64748b;
            margin-top: 1px;
        }
        .footer {
            position: fixed;
            bottom: -11mm;
            left: 0;
            right: 0;
            font-size: 6.8px;
            color: #94a3b8;
            border-top: 0.5px solid #e2e8f0;
            padding-top: 3px;
        }
    </style>
</head>
<body>
    <div class="footer">
        <table style="width: 100%; border-collapse: collapse;">
            <tr>
                <td class="text-left">RIM Konstruksi · Dokumen Laporan Perusahaan</td>
                <td class="text-right">Dicetak: {{ $generatedDateLong }}</td>
            </tr>
        </table>
    </div>

    <table class="header-table">
        <tr>
            @if($logoDataUri)
                <td class="brand-logo">
                    <img src="{{ $logoDataUri }}" alt="RIM">
                </td>
            @endif
            <td>
                <div class="brand-name">{{ $office->company_name ?? 'RIM Projects & Construction' }}</div>
                <div class="brand-sub">{{ $office->company_address ?? 'Bandung, Jawa Barat' }}</div>
            </td>
            <td class="meta-right">
                <div><strong>{{ $office->company_phone ?? '' }}</strong></div>
                <div>{{ $office->company_email ?? '' }}</div>
            </td>
        </tr>
    </table>

    <div class="doc-title">{{ $table['title'] }}</div>
    <div class="doc-subtitle">{{ $table['subtitle'] }}</div>
    <div>
        <span class="filter-pill"><strong>Periode:</strong> {{ $periodLabel }}</span>
        <span class="filter-pill"><strong>Cakupan:</strong> {{ $projectLabel }}</span>
    </div>

    <table class="kpi-table">
        <tr>
            @foreach($table['summary_cards'] as $card)
                <td class="kpi-cell">
                    <div class="kpi-label">{{ $card['label'] }}</div>
                    <div class="kpi-value">{{ $card['value'] }}</div>
                </td>
            @endforeach
        </tr>
    </table>

    <table class="data-table">
        <thead>
            <tr>
                @foreach($table['columns'] as $col)
                    <th class="text-{{ $col['align'] }}">{{ $col['label'] }}</th>
                @endforeach
            </tr>
        </thead>
        <tbody>
            @if(empty($table['rows']))
                <tr>
                    <td colspan="{{ count($table['columns']) }}" class="empty-box">
                        Tidak ada data untuk periode dan filter yang dipilih.
                    </td>
                </tr>
            @else
                @foreach($table['rows'] as $row)
                    <tr>
                        @foreach($row as $i => $cell)
                            <td class="text-{{ $table['columns'][$i]['align'] ?? 'left' }}">{{ $cell }}</td>
                        @endforeach
                    </tr>
                @endforeach
                @if(!empty($table['totals_row']))
                    <tr class="totals-row">
                        @foreach($table['totals_row'] as $i => $cell)
                            <td class="text-{{ $table['columns'][$i]['align'] ?? 'left' }}">{{ $cell }}</td>
                        @endforeach
                    </tr>
                @endif
            @endif
        </tbody>
    </table>

    <div class="sign-wrap">
        <div class="sign-box">
            <div class="sign-date">Bandung, {{ $generatedDateLong }}</div>
            <div class="sign-role">Mengetahui,</div>
            <div class="sign-visual">
                @if($stampDataUri)
                    <img src="{{ $stampDataUri }}" class="stamp-img" alt="Cap RIM">
                @endif
                @if($signatureDataUri)
                    <img src="{{ $signatureDataUri }}" class="sig-img" alt="TTD">
                @endif
            </div>
            <div class="sign-name">Rahman Hakim</div>
            <div class="sign-title">Principal Architect / Director</div>
        </div>
    </div>

    <script type="text/php">
        if (isset($pdf)) {
            $font = $fontMetrics->getFont("Helvetica", "normal");
            $pdf->page_text($pdf->get_width() - 78, $pdf->get_height() - 26, "Hal. {PAGE_NUM} / {PAGE_COUNT}", $font, 7, array(0.58, 0.64, 0.72));
        }
    </script>
</body>
</html>
