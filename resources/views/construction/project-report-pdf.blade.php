<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Proyek — {{ $project->resolvedProjectCode() }}</title>
    <style>
        @page { margin: 14mm 14mm; }
        body { font-family: Helvetica, Arial, sans-serif; color: #1f2937; font-size: 9.6px; line-height: 1.45; }
        table { width: 100%; border-collapse: collapse; }
        .doc-title { font-size: 17px; font-weight: bold; letter-spacing: 0.8px; color: #0f1d36; text-align: right; }
        .doc-sub { font-size: 8.5px; font-weight: bold; letter-spacing: 0.6px; color: #c97a1a; text-align: right; margin-top: 2px; }
        .divider { border-top: 2px solid #0f1d36; margin: 10px 0 12px; }
        .meta-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 5px; padding: 9px 12px; margin-bottom: 12px; }
        .meta-box td { padding: 2px 4px; font-size: 9.2px; }
        .meta-label { width: 112px; font-weight: bold; color: #334155; }
        .section-title { font-size: 10px; font-weight: bold; color: #0f1d36; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 3px; margin: 12px 0 6px; }
        .data-table { border: 1px solid #cbd5e1; margin-top: 4px; }
        .data-table th { background: #0f1d36; color: #ffffff; padding: 5.5px 7px; font-size: 8.6px; text-align: left; }
        .data-table th.num, .data-table td.num { text-align: right; }
        .data-table td { padding: 5px 7px; border-top: 1px solid #e2e8f0; font-size: 9px; }
        .data-table tr.group td { background: #f1f5f9; font-weight: bold; color: #0f1d36; font-size: 8.6px; letter-spacing: 0.4px; }
        .data-table tr.total td { background: #eef2f7; font-weight: bold; border-top: 1.5px solid #0f1d36; }
        .kpi-table td { width: 33.33%; border: 1px solid #cbd5e1; background: #ffffff; padding: 8px 10px; text-align: center; }
        .kpi-label { font-size: 8px; text-transform: uppercase; color: #64748b; font-weight: bold; }
        .kpi-value { font-size: 13px; font-weight: bold; color: #0f1d36; margin-top: 2px; }
        .neg { color: #b91c1c; }
        .pos { color: #047857; }
    </style>
</head>
<body>
    @php
        $sectionTitles = [
            'overview' => 'RINGKASAN & LABA RUGI PROYEK',
            'pnl' => 'LAPORAN LABA RUGI KOMPARATIF',
            'purchases' => 'LAPORAN PEMBELIAN MATERIAL',
            'attendance' => 'LAPORAN ABSENSI PEKERJA',
            'payroll' => 'LAPORAN PAYROLL UPAH PEKERJA',
            'payments' => 'LAPORAN PEMBAYARAN KLIEN',
            'subcontracts' => 'LAPORAN SUBKONTRAKTOR (SPK)',
            'equipment' => 'LAPORAN SEWA ALAT',
        ];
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
                <div class="doc-title">{{ $sectionTitles[$section] ?? 'LAPORAN PROYEK' }}</div>
                <div class="doc-sub">RIM KONSTRUKSI — {{ $project->resolvedProjectCode() }}</div>
            </td>
        </tr>
    </table>

    <div class="divider"></div>

    <div class="meta-box">
        <table>
            <tr>
                <td class="meta-label">PROYEK</td>
                <td style="width: 38%;">: <strong>{{ $project->name }}</strong></td>
                <td class="meta-label">PERIODE LAPORAN</td>
                <td>: {{ $report['date_from'] }} s/d {{ $report['date_to'] }}</td>
            </tr>
            <tr>
                <td class="meta-label">KLIEN</td>
                <td>: {{ $project->client_name }}</td>
                <td class="meta-label">PERIODE PEMBANDING</td>
                <td>: {{ $report['prev_from'] }} s/d {{ $report['prev_to'] }}</td>
            </tr>
            <tr>
                <td class="meta-label">NILAI KONTRAK</td>
                <td>: Rp {{ number_format($report['contract_value'], 0, ',', '.') }}</td>
                <td class="meta-label">TARIF PPh 4(2) FINAL</td>
                <td>: {{ $report['pph_rate'] }}%</td>
            </tr>
        </table>
    </div>

    <table class="kpi-table">
        <tr>
            <td>
                <div class="kpi-label">Pendapatan Periode Ini</div>
                <div class="kpi-value pos">Rp {{ number_format($report['current']['total_revenue'], 0, ',', '.') }}</div>
            </td>
            <td>
                <div class="kpi-label">Total Biaya (incl. PPh)</div>
                <div class="kpi-value neg">Rp {{ number_format($report['current']['total_expenses'], 0, ',', '.') }}</div>
            </td>
            <td>
                <div class="kpi-label">Laba / Rugi Bersih ({{ $report['margin_percent'] }}%)</div>
                <div class="kpi-value {{ $report['current']['net_profit'] >= 0 ? 'pos' : 'neg' }}">
                    Rp {{ number_format($report['current']['net_profit'], 0, ',', '.') }}
                </div>
            </td>
        </tr>
    </table>

    <div class="section-title">Laporan Laba Rugi Komparatif</div>
    <table class="data-table">
        <thead>
            <tr>
                <th>Keterangan</th>
                <th class="num" style="width: 120px;">Periode Ini</th>
                <th class="num" style="width: 120px;">Periode Lalu</th>
                <th class="num" style="width: 80px;">Perubahan</th>
            </tr>
        </thead>
        <tbody>
            <tr class="group"><td colspan="4">PENDAPATAN</td></tr>
            <tr>
                <td>Pembayaran Klien (Termin)</td>
                <td class="num">Rp {{ number_format($report['current']['pembayaran_klien'], 0, ',', '.') }}</td>
                <td class="num">Rp {{ number_format($report['previous']['pembayaran_klien'], 0, ',', '.') }}</td>
                <td class="num">-</td>
            </tr>
            <tr>
                <td>Pendapatan Lainnya</td>
                <td class="num">Rp {{ number_format($report['current']['other_income'], 0, ',', '.') }}</td>
                <td class="num">Rp {{ number_format($report['previous']['other_income'], 0, ',', '.') }}</td>
                <td class="num">-</td>
            </tr>
            <tr class="total">
                <td>Total Pendapatan</td>
                <td class="num pos">Rp {{ number_format($report['current']['total_revenue'], 0, ',', '.') }}</td>
                <td class="num">Rp {{ number_format($report['previous']['total_revenue'], 0, ',', '.') }}</td>
                <td class="num">{{ $report['deltas']['total_revenue'] !== null ? $report['deltas']['total_revenue'].'%' : 'Baru' }}</td>
            </tr>

            <tr class="group"><td colspan="4">BIAYA OPERASIONAL &amp; PAJAK</td></tr>
            @foreach ([
                ['Pembelian Material', 'pembelian_material'],
                ['Gaji, Upah & Kasbon', 'gaji_upah'],
                ['Subkontraktor (SPK)', 'subkon'],
                ['Sewa Alat & Equipment', 'sewa_alat'],
                ['Operasional & Lainnya', 'operasional'],
                ['PPh 4(2) Final ('.$report['pph_rate'].'%)', 'pph_final'],
            ] as [$lbl, $key])
                <tr>
                    <td>{{ $lbl }}</td>
                    <td class="num">Rp {{ number_format($report['current'][$key], 0, ',', '.') }}</td>
                    <td class="num">Rp {{ number_format($report['previous'][$key], 0, ',', '.') }}</td>
                    <td class="num">{{ $report['deltas'][$key] !== null ? $report['deltas'][$key].'%' : '-' }}</td>
                </tr>
            @endforeach
            <tr class="total">
                <td>Total Biaya</td>
                <td class="num neg">Rp {{ number_format($report['current']['total_expenses'], 0, ',', '.') }}</td>
                <td class="num">Rp {{ number_format($report['previous']['total_expenses'], 0, ',', '.') }}</td>
                <td class="num">{{ $report['deltas']['total_expenses'] !== null ? $report['deltas']['total_expenses'].'%' : '-' }}</td>
            </tr>
            <tr class="total">
                <td>LABA / RUGI BERSIH</td>
                <td class="num {{ $report['current']['net_profit'] >= 0 ? 'pos' : 'neg' }}">Rp {{ number_format($report['current']['net_profit'], 0, ',', '.') }}</td>
                <td class="num">Rp {{ number_format($report['previous']['net_profit'], 0, ',', '.') }}</td>
                <td class="num">{{ $report['deltas']['net_profit'] !== null ? $report['deltas']['net_profit'].'%' : '-' }}</td>
            </tr>
        </tbody>
    </table>

    @if (! empty($report['outstanding_liabilities']['items']))
        <div class="section-title">Hutang Outstanding (Posisi Saat Ini — Tidak Terpengaruh Filter Tanggal)</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 95px;">Referensi</th>
                    <th>Pihak / Keterangan</th>
                    <th style="width: 90px;">Jatuh Tempo</th>
                    <th class="num" style="width: 120px;">Sisa Kewajiban</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($report['outstanding_liabilities']['items'] as $liab)
                    <tr>
                        <td>{{ $liab['ref_no'] }}</td>
                        <td>{{ $liab['counterparty'] }}</td>
                        <td>{{ $liab['due_date'] }}</td>
                        <td class="num neg">Rp {{ number_format($liab['remaining_amount'], 0, ',', '.') }}</td>
                    </tr>
                @endforeach
                <tr class="total">
                    <td colspan="3" style="text-align: right;">TOTAL HUTANG OUTSTANDING</td>
                    <td class="num neg">Rp {{ number_format($report['outstanding_liabilities']['total'], 0, ',', '.') }}</td>
                </tr>
            </tbody>
        </table>
    @endif

    @if ($section === 'subcontracts' && ! empty($report['slices']['subcontracts']))
        <div class="section-title">Rincian Kontrak Subkon (SPK)</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th>SPK</th>
                    <th>Vendor &amp; Lingkup</th>
                    <th class="num">Progress</th>
                    <th class="num">Nilai Kontrak</th>
                    <th class="num">Dibayar</th>
                    <th class="num">Sisa</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($report['slices']['subcontracts'] as $s)
                    <tr>
                        <td>{{ $s['ref_no'] }}</td>
                        <td>{{ $s['vendor_name'] }} — {{ $s['scope_title'] }}</td>
                        <td class="num">{{ $s['progress_percent'] }}%</td>
                        <td class="num">Rp {{ number_format($s['contract_value'], 0, ',', '.') }}</td>
                        <td class="num">Rp {{ number_format($s['paid_amount'], 0, ',', '.') }}</td>
                        <td class="num">Rp {{ number_format($s['remaining_amount'], 0, ',', '.') }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    @if ($section === 'equipment' && ! empty($report['slices']['equipments']))
        <div class="section-title">Rincian Sewa Alat</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th>Ref</th>
                    <th>Alat</th>
                    <th>Vendor</th>
                    <th>Periode</th>
                    <th class="num">Total</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($report['slices']['equipments'] as $e)
                    <tr>
                        <td>{{ $e['ref_no'] }}</td>
                        <td>{{ $e['equipment_name'] }}</td>
                        <td>{{ $e['vendor_name'] }}</td>
                        <td>{{ $e['period'] }}</td>
                        <td class="num">Rp {{ number_format($e['total_cost'], 0, ',', '.') }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    <table style="margin-top: 26px; page-break-inside: avoid;">
        <tr>
            <td style="width: 58%; vertical-align: bottom; font-size: 8.5px; color: #64748b;">
                Laporan ini diterbitkan secara resmi oleh <strong>RIM Projects (Divisi Konstruksi)</strong>.
            </td>
            <td style="width: 42%; vertical-align: bottom; text-align: center; font-size: 9.5px; color: #334155;">
                Bandung, {{ now()->format('d M Y') }}<br>
                <strong>FOUNDER</strong><br>
                <div style="display: inline-block; position: relative; height: 82px; width: 160px; margin: 6px 0 4px;">
                    @if (! empty($stampDataUri))
                        <img src="{{ $stampDataUri }}" alt="Cap RIM Projects" style="position: absolute; left: 24px; top: 12px; width: 112px; height: 58px; opacity: 0.72;">
                    @endif
                    @if (! empty($signatureDataUri))
                        <img src="{{ $signatureDataUri }}" alt="TTD Rahman Hakim" style="position: absolute; left: 52px; top: 1px; width: 57px; height: 80px;">
                    @endif
                </div><br>
                <strong style="border-top: 1px solid #374151; padding-top: 4px; display: inline-block; min-width: 140px;">
                    Rahman Hakim
                </strong>
            </td>
        </tr>
    </table>
</body>
</html>
