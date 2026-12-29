<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Proyek — {{ $project->resolvedProjectCode() }}</title>
    <style>
        @page { margin: 12mm 12mm 14mm 12mm; }
        body { font-family: Helvetica, Arial, sans-serif; color: #1f2937; font-size: 9px; line-height: 1.42; margin: 0; }
        table { width: 100%; border-collapse: collapse; }
        .doc-title { font-size: 14px; font-weight: bold; letter-spacing: 0.5px; color: #0f2744; text-align: right; }
        .doc-sub { font-size: 8px; font-weight: bold; letter-spacing: 0.5px; color: #d97706; text-align: right; margin-top: 2px; }
        .divider-navy { border-top: 2px solid #0f2744; margin: 9px 0 1px; }
        .divider-amber { border-top: 1px solid #d97706; margin: 0 0 10px; }
        .meta-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 5px; padding: 8px 11px; margin-bottom: 11px; }
        .meta-box td { padding: 2px 4px; font-size: 8.6px; }
        .meta-label { width: 105px; font-weight: bold; color: #475569; }
        .section-title { font-size: 9px; font-weight: bold; color: #0f2744; text-transform: uppercase; letter-spacing: 0.4px; border-left: 2.5px solid #0f2744; padding-left: 6px; margin: 12px 0 6px; }
        .data-table { border: 1px solid #cbd5e1; margin-top: 4px; }
        .data-table th { background: #0f2744; color: #ffffff; padding: 5px 6px; font-size: 7.4px; text-transform: uppercase; letter-spacing: 0.3px; text-align: left; }
        .data-table th.num, .data-table td.num { text-align: right; }
        .data-table th.ctr, .data-table td.ctr { text-align: center; }
        .data-table td { padding: 5px 6px; border-top: 1px solid #e2e8f0; font-size: 8.2px; vertical-align: top; }
        .data-table tbody tr:nth-child(even) td { background: #f8fafc; }
        .data-table tr.group td { background: #f1f5f9 !important; font-weight: bold; color: #0f2744; font-size: 7.8px; letter-spacing: 0.4px; text-transform: uppercase; }
        .data-table tr.total td { background: #eef2f7 !important; font-weight: bold; border-top: 1.5px solid #0f2744; }
        .kpi-table { border-collapse: separate; border-spacing: 6px 0; margin-left: -6px; margin-right: -6px; width: calc(100% + 12px); margin-bottom: 10px; }
        .kpi-table td { border: 1px solid #cbd5e1; border-radius: 5px; background: #ffffff; padding: 7px 9px; vertical-align: top; }
        .kpi-label { font-size: 7px; text-transform: uppercase; color: #64748b; font-weight: bold; letter-spacing: 0.4px; }
        .kpi-value { font-size: 11.5px; font-weight: bold; color: #0f2744; margin-top: 2px; }
        .kpi-sub { font-size: 6.8px; color: #64748b; margin-top: 1px; }
        .neg { color: #b91c1c; }
        .pos { color: #047857; }
        .empty-row { text-align: center; color: #94a3b8; padding: 14px !important; }
        .pill { display: inline-block; border-radius: 8px; padding: 1.5px 6px; font-size: 7.2px; font-weight: bold; background: #f1f5f9; color: #334155; }
        .pill-green { background: #ecfdf5; color: #047857; }
        .pill-amber { background: #fffbeb; color: #b45309; }
        .pill-rose { background: #fef2f2; color: #be123c; }
        .pill-sky { background: #f0f9ff; color: #0369a1; }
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
        $kpis = $report['section_kpis'] ?? [];
    @endphp

    {{-- Header RIM Projects --}}
    <table>
        <tr>
            <td style="width: 44%; vertical-align: middle;">
                @if (! empty($logoDataUri))
                    <img src="{{ $logoDataUri }}" alt="RIM Projects" style="height: 30px; width: auto; vertical-align: middle;">
                @else
                    <strong style="font-size: 14px; color: #0f2744;">RIM PROJECTS</strong>
                @endif
                <div style="font-size: 7.6px; color: #475569; margin-top: 2px;">
                    Jl Edelweiss II Blok D2 -04, Komplek Permata Biru, Cinunuk, Bandung
                </div>
            </td>
            <td style="width: 56%; vertical-align: middle;">
                <div class="doc-title">{{ $sectionTitles[$section] ?? 'LAPORAN PROYEK' }}</div>
                <div class="doc-sub">RIM KONSTRUKSI &middot; {{ $project->resolvedProjectCode() }}</div>
            </td>
        </tr>
    </table>
    <div class="divider-navy"></div>
    <div class="divider-amber"></div>

    {{-- Metadata Strip --}}
    <div class="meta-box">
        <table>
            <tr>
                <td class="meta-label">PROYEK</td>
                <td style="width: 40%;">: <strong>{{ $project->name }}</strong></td>
                <td class="meta-label">PERIODE LAPORAN</td>
                <td>: {{ $report['date_from'] }} s/d {{ $report['date_to'] }}</td>
            </tr>
            <tr>
                <td class="meta-label">KLIEN</td>
                <td>: {{ $project->client_name }}</td>
                @if (in_array($section, ['overview', 'pnl'], true))
                    <td class="meta-label">PEMBANDING / PPh</td>
                    <td>: {{ $report['prev_from'] }} s/d {{ $report['prev_to'] }} (PPh {{ $report['pph_rate'] }}%)</td>
                @else
                    <td class="meta-label">TANGGAL CETAK</td>
                    <td>: {{ now()->format('d M Y') }}</td>
                @endif
            </tr>
        </table>
    </div>

    {{-- =================== SECTION-SPECIFIC BODY =================== --}}

    @if ($section === 'purchases')
        @php $kp = $kpis['purchases'] ?? ['total_orders' => 0, 'total_value' => 0, 'total_tax' => 0, 'unpaid_remaining' => 0]; @endphp
        <table class="kpi-table">
            <tr>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Pembelian</div>
                    <div class="kpi-value">{{ $kp['total_orders'] }}</div>
                    <div class="kpi-sub">Jumlah nota/order</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Nilai</div>
                    <div class="kpi-value">Rp {{ number_format($kp['total_value'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Akumulasi pembelian</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Pajak (PPN)</div>
                    <div class="kpi-value">Rp {{ number_format($kp['total_tax'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Akumulasi PPN</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Sisa Belum Terbayar</div>
                    <div class="kpi-value neg">Rp {{ number_format($kp['unpaid_remaining'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Dari nota periode ini</div>
                </td>
            </tr>
        </table>

        <div class="section-title">Riwayat Pembelian Material</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 62px;">Tanggal</th>
                    <th style="width: 68px;">No. Invoice</th>
                    <th>Supplier</th>
                    <th class="num" style="width: 66px;">Subtotal</th>
                    <th class="num" style="width: 50px;">Diskon</th>
                    <th class="num" style="width: 66px;">Total</th>
                    <th class="num" style="width: 66px;">Terbayar</th>
                    <th class="num" style="width: 60px;">Sisa</th>
                    <th style="width: 72px;">Metode</th>
                    <th class="ctr" style="width: 46px;">Status</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['slices']['purchases'] as $p)
                    @php
                        $st = $p['status_label'] ?? ($p['payment_type'] === 'cash' ? 'Paid' : 'Unpaid');
                    @endphp
                    <tr>
                        <td>{{ $p['date'] }}</td>
                        <td>{{ $p['invoice_number'] ?? '-' }}</td>
                        <td><strong>{{ $p['supplier_name'] }}</strong></td>
                        <td class="num">Rp {{ number_format($p['subtotal'] ?? $p['total_amount'], 0, ',', '.') }}</td>
                        <td class="num">{{ ($p['discount_amount'] ?? 0) > 0 ? 'Rp '.number_format($p['discount_amount'], 0, ',', '.') : '-' }}</td>
                        <td class="num"><strong>Rp {{ number_format($p['total_amount'], 0, ',', '.') }}</strong></td>
                        <td class="num">Rp {{ number_format($p['paid_amount'] ?? ($p['payment_type'] === 'cash' ? $p['total_amount'] : 0), 0, ',', '.') }}</td>
                        <td class="num">Rp {{ number_format($p['remaining_amount'] ?? 0, 0, ',', '.') }}</td>
                        <td>{{ $p['account_name'] ?? $p['payment_type'] }}</td>
                        <td class="ctr"><span class="pill {{ $st === 'Paid' ? 'pill-green' : ($st === 'Partial' ? 'pill-amber' : 'pill-rose') }}">{{ $st }}</span></td>
                    </tr>
                @empty
                    <tr><td colspan="10" class="empty-row">Tidak ada pembelian material pada periode ini.</td></tr>
                @endforelse
                @if (! empty($report['slices']['purchases']))
                    <tr class="total">
                        <td colspan="5">TOTAL PEMBELIAN ({{ count($report['slices']['purchases']) }} NOTA)</td>
                        <td class="num">Rp {{ number_format($kp['total_value'], 0, ',', '.') }}</td>
                        <td colspan="4"></td>
                    </tr>
                @endif
            </tbody>
        </table>

    @elseif ($section === 'attendance')
        @php
            $ka = $kpis['attendance'] ?? ['present_records' => 0, 'absent_records' => 0, 'total_overtime_hours' => 0, 'registered_workers' => 0];
            $dailyAtt = $report['slices']['attendance_daily'] ?? [];
        @endphp
        <table class="kpi-table">
            <tr>
                <td style="width: 25%;">
                    <div class="kpi-label">Hadir</div>
                    <div class="kpi-value pos">{{ $ka['present_records'] }}</div>
                    <div class="kpi-sub">Record hadir</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Tidak Hadir</div>
                    <div class="kpi-value neg">{{ $ka['absent_records'] }}</div>
                    <div class="kpi-sub">Izin / sakit / alpa</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Lembur</div>
                    <div class="kpi-value">{{ $ka['total_overtime_hours'] }} jam</div>
                    <div class="kpi-sub">Akumulasi lembur</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Pekerja Terdaftar</div>
                    <div class="kpi-value">{{ $ka['registered_workers'] }}</div>
                    <div class="kpi-sub">Kru proyek aktif</div>
                </td>
            </tr>
        </table>

        <div class="section-title">Rekapitulasi Absensi Per Pekerja</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th>Pekerja</th>
                    <th style="width: 74px;">Jabatan</th>
                    <th class="num" style="width: 38px;">Hadir</th>
                    <th class="num" style="width: 36px;">Izin</th>
                    <th class="num" style="width: 36px;">Sakit</th>
                    <th class="num" style="width: 36px;">Alpa</th>
                    <th class="num" style="width: 48px;">Total</th>
                    <th class="num" style="width: 54px;">Lembur</th>
                    <th class="num" style="width: 82px;">Total Gaji</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['slices']['attendance'] as $a)
                    <tr>
                        <td><strong>{{ $a['worker_name'] }}</strong></td>
                        <td>{{ $a['role_label'] ?? '-' }}</td>
                        <td class="num">{{ $a['h'] }}</td>
                        <td class="num">{{ $a['i'] }}</td>
                        <td class="num">{{ $a['s'] }}</td>
                        <td class="num">{{ $a['a'] }}</td>
                        <td class="num">{{ $a['total_days'] ?? ($a['h'] + $a['i'] + $a['s'] + $a['a']) }}</td>
                        <td class="num">{{ $a['overtime_hours'] }}j</td>
                        <td class="num"><strong>Rp {{ number_format($a['total_wage'], 0, ',', '.') }}</strong></td>
                    </tr>
                @empty
                    <tr><td colspan="9" class="empty-row">Tidak ada data absensi pada periode ini.</td></tr>
                @endforelse
            </tbody>
        </table>

        @if (! empty($dailyAtt))
            <div class="section-title">Detail Absensi Harian</div>
            <table class="data-table">
                <thead>
                    <tr>
                        <th style="width: 66px;">Tanggal</th>
                        <th>Pekerja</th>
                        <th style="width: 62px;">Jabatan</th>
                        <th class="ctr" style="width: 58px;">Status</th>
                        <th class="ctr" style="width: 42px;">Masuk</th>
                        <th class="ctr" style="width: 42px;">Keluar</th>
                        <th class="num" style="width: 44px;">Lembur</th>
                        <th class="num" style="width: 72px;">Gaji Hari Ini</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach ($dailyAtt as $da)
                        <tr>
                            <td>{{ $da['date'] }}</td>
                            <td>{{ $da['worker_name'] }}</td>
                            <td>{{ $da['role_label'] }}</td>
                            <td class="ctr"><span class="pill {{ in_array($da['status'], ['present', 'half_day'], true) ? 'pill-green' : ($da['status'] === 'permit' ? 'pill-amber' : 'pill-rose') }}">{{ ucfirst($da['status_label']) }}</span></td>
                            <td class="ctr">{{ $da['clock_in'] }}</td>
                            <td class="ctr">{{ $da['clock_out'] }}</td>
                            <td class="num">{{ $da['overtime_hours'] }}j</td>
                            <td class="num">Rp {{ number_format($da['total_wage'], 0, ',', '.') }}</td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        @endif

    @elseif ($section === 'payroll')
        @php
            $ky = $kpis['payroll'] ?? ['total_items' => 0, 'gross_total' => 0, 'deduction_total' => 0, 'net_total' => 0];
            $pItems = $report['slices']['payroll_items'] ?? [];
        @endphp
        <table class="kpi-table">
            <tr>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Slip Payroll</div>
                    <div class="kpi-value">{{ $ky['total_items'] }}</div>
                    <div class="kpi-sub">Jumlah penggajian</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Gaji Bruto</div>
                    <div class="kpi-value">Rp {{ number_format($ky['gross_total'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Gaji kotor</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Potongan</div>
                    <div class="kpi-value neg">Rp {{ number_format($ky['deduction_total'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Potongan kasbon</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Gaji Bersih</div>
                    <div class="kpi-value pos">Rp {{ number_format($ky['net_total'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Take home pay</div>
                </td>
            </tr>
        </table>

        <div class="section-title">Riwayat Penggajian Pekerja</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 62px;">Periode</th>
                    <th>Pekerja</th>
                    <th style="width: 58px;">Jabatan</th>
                    <th class="ctr" style="width: 40px;">PTKP</th>
                    <th class="ctr" style="width: 52px;">Tipe</th>
                    <th class="num" style="width: 70px;">Gaji Bruto</th>
                    <th class="num" style="width: 64px;">Pot. Kasbon</th>
                    <th class="num" style="width: 70px;">Gaji Bersih</th>
                    <th class="ctr" style="width: 44px;">Status</th>
                    <th style="width: 62px;">Dibayar</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($pItems as $pi)
                    <tr>
                        <td>{{ $pi['period_end_formatted'] }}</td>
                        <td><strong>{{ $pi['worker_name'] }}</strong></td>
                        <td>{{ $pi['role_label'] }}</td>
                        <td class="ctr">{{ $pi['ptkp_status'] }}</td>
                        <td class="ctr">{{ $pi['cycle_label'] }}</td>
                        <td class="num">Rp {{ number_format($pi['gross_wage'], 0, ',', '.') }}</td>
                        <td class="num neg">Rp {{ number_format($pi['kasbon_deduction'], 0, ',', '.') }}</td>
                        <td class="num"><strong>Rp {{ number_format($pi['net_wage'], 0, ',', '.') }}</strong></td>
                        <td class="ctr"><span class="pill pill-green">{{ $pi['status_label'] }}</span></td>
                        <td>{{ $pi['payment_date_formatted'] }}</td>
                    </tr>
                @empty
                    @forelse ($report['slices']['payrolls'] as $pr)
                        <tr>
                            <td>{{ $pr['period'] }}</td>
                            <td colspan="4">{{ $pr['ref_no'] }}</td>
                            <td class="num">Rp {{ number_format($pr['gross_total'], 0, ',', '.') }}</td>
                            <td class="num neg">Rp {{ number_format($pr['kasbon_deduction_total'], 0, ',', '.') }}</td>
                            <td class="num"><strong>Rp {{ number_format($pr['net_paid_total'], 0, ',', '.') }}</strong></td>
                            <td class="ctr"><span class="pill pill-green">Paid</span></td>
                            <td>{{ $pr['date'] }}</td>
                        </tr>
                    @empty
                        <tr><td colspan="10" class="empty-row">Tidak ada riwayat penggajian pada periode ini.</td></tr>
                    @endforelse
                @endforelse
                @if ($ky['gross_total'] > 0)
                    <tr class="total">
                        <td colspan="5">TOTAL PAYROLL PERIODE INI</td>
                        <td class="num">Rp {{ number_format($ky['gross_total'], 0, ',', '.') }}</td>
                        <td class="num neg">Rp {{ number_format($ky['deduction_total'], 0, ',', '.') }}</td>
                        <td class="num pos">Rp {{ number_format($ky['net_total'], 0, ',', '.') }}</td>
                        <td colspan="2"></td>
                    </tr>
                @endif
            </tbody>
        </table>

    @elseif ($section === 'payments')
        @php $kpm = $kpis['payments'] ?? ['total_received' => 0, 'tx_count' => 0, 'termin_total' => 0, 'retention_total' => 0, 'other_total' => 0]; @endphp
        <table class="kpi-table">
            <tr>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Penerimaan</div>
                    <div class="kpi-value pos">Rp {{ number_format($kpm['total_received'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">{{ $kpm['tx_count'] }} transaksi</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Termin</div>
                    <div class="kpi-value">Rp {{ number_format($kpm['termin_total'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Pembayaran termin</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Retensi</div>
                    <div class="kpi-value">Rp {{ number_format($kpm['retention_total'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Pencairan retensi</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Piutang &amp; Lainnya</div>
                    <div class="kpi-value">Rp {{ number_format($kpm['other_total'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Ad-hoc</div>
                </td>
            </tr>
        </table>

        <div class="section-title">Riwayat Pembayaran Klien</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 72px;">Tanggal</th>
                    <th>Klien</th>
                    <th style="width: 68px;">Kategori</th>
                    <th>Milestone / Termin</th>
                    <th class="num" style="width: 90px;">Jumlah</th>
                    <th style="width: 92px;">Metode</th>
                    <th style="width: 76px;">Referensi</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['slices']['payments'] as $pm)
                    <tr>
                        <td>{{ $pm['date'] }}</td>
                        <td><strong>{{ $pm['client_name'] ?? $project->client_name }}</strong></td>
                        <td>{{ $pm['category_label'] ?? 'Termin' }}</td>
                        <td>{{ $pm['term_name'] }}</td>
                        <td class="num pos"><strong>Rp {{ number_format($pm['amount'], 0, ',', '.') }}</strong></td>
                        <td>{{ $pm['account_name'] }}</td>
                        <td>{{ $pm['reference_number'] ?? '-' }}</td>
                    </tr>
                @empty
                    <tr><td colspan="7" class="empty-row">Tidak ada pembayaran klien pada periode ini.</td></tr>
                @endforelse
                @if (! empty($report['slices']['payments']))
                    <tr class="total">
                        <td colspan="4">TOTAL PENERIMAAN ({{ $kpm['tx_count'] }} TRANSAKSI)</td>
                        <td class="num pos">Rp {{ number_format($kpm['total_received'], 0, ',', '.') }}</td>
                        <td colspan="2"></td>
                    </tr>
                @endif
            </tbody>
        </table>

    @elseif ($section === 'subcontracts')
        @php $ks = $kpis['subcontracts'] ?? ['total_contracts' => 0, 'total_value' => 0, 'paid_in_period' => 0, 'remaining_total' => 0]; @endphp
        <table class="kpi-table">
            <tr>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Kontrak</div>
                    <div class="kpi-value">{{ $ks['total_contracts'] }}</div>
                    <div class="kpi-sub">SPK terdaftar</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Nilai Kontrak</div>
                    <div class="kpi-value">Rp {{ number_format($ks['total_value'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Nilai kontrak</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Terbayar (Periode)</div>
                    <div class="kpi-value pos">Rp {{ number_format($ks['paid_in_period'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Dibayar dalam periode</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Sisa Tagihan</div>
                    <div class="kpi-value neg">Rp {{ number_format($ks['remaining_total'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Sisa kewajiban</div>
                </td>
            </tr>
        </table>

        <div class="section-title">Daftar Kontrak Subkontraktor (SPK)</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th>Subkontraktor</th>
                    <th>Lingkup Pekerjaan</th>
                    <th style="width: 58px;">Mulai</th>
                    <th style="width: 58px;">Selesai</th>
                    <th class="num" style="width: 72px;">Nilai Kontrak</th>
                    <th class="num" style="width: 66px;">Terbayar</th>
                    <th class="num" style="width: 68px;">Sisa Hutang</th>
                    <th class="ctr" style="width: 48px;">Progress</th>
                    <th class="ctr" style="width: 46px;">Status</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['slices']['subcontracts'] as $s)
                    <tr>
                        <td><strong>{{ $s['vendor_name'] }}</strong><br><span style="color:#64748b;font-size:7px;">{{ $s['ref_no'] }}</span></td>
                        <td>{{ $s['scope_title'] }}</td>
                        <td>{{ $s['start_date'] ?? '-' }}</td>
                        <td>{{ $s['end_date'] ?? '-' }}</td>
                        <td class="num">Rp {{ number_format($s['contract_value'], 0, ',', '.') }}</td>
                        <td class="num pos">Rp {{ number_format($s['paid_in_period'] ?? $s['paid_amount'], 0, ',', '.') }}</td>
                        <td class="num neg"><strong>Rp {{ number_format($s['remaining_amount'], 0, ',', '.') }}</strong></td>
                        <td class="ctr">{{ $s['progress_percent'] }}%</td>
                        <td class="ctr"><span class="pill pill-sky">{{ $s['status_label'] ?? ucfirst($s['status']) }}</span></td>
                    </tr>
                @empty
                    <tr><td colspan="9" class="empty-row">Tidak ada kontrak subkontraktor pada proyek ini.</td></tr>
                @endforelse
            </tbody>
        </table>

    @elseif ($section === 'equipment')
        @php $ke = $kpis['equipment'] ?? ['total_rentals' => 0, 'total_estimate' => 0, 'paid_in_period' => 0, 'remaining_total' => 0]; @endphp
        <table class="kpi-table">
            <tr>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Sewa</div>
                    <div class="kpi-value">{{ $ke['total_rentals'] }}</div>
                    <div class="kpi-sub">Alat disewa</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Total Estimasi</div>
                    <div class="kpi-value">Rp {{ number_format($ke['total_estimate'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Estimasi biaya</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Dibayar (Periode)</div>
                    <div class="kpi-value pos">Rp {{ number_format($ke['paid_in_period'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Cicilan sewa</div>
                </td>
                <td style="width: 25%;">
                    <div class="kpi-label">Sisa Tagihan</div>
                    <div class="kpi-value neg">Rp {{ number_format($ke['remaining_total'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Belum dibayar</div>
                </td>
            </tr>
        </table>

        <div class="section-title">Daftar Sewa Alat Proyek</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th>Alat</th>
                    <th>Vendor</th>
                    <th class="num" style="width: 36px;">Qty</th>
                    <th class="num" style="width: 68px;">Tarif</th>
                    <th style="width: 60px;">Mulai</th>
                    <th style="width: 60px;">Selesai</th>
                    <th class="num" style="width: 72px;">Estimasi</th>
                    <th class="num" style="width: 66px;">Dibayar</th>
                    <th class="num" style="width: 66px;">Sisa</th>
                    <th class="ctr" style="width: 50px;">Status</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($report['slices']['equipments'] as $eq)
                    <tr>
                        <td><strong>{{ $eq['equipment_name'] }}</strong></td>
                        <td>{{ $eq['vendor_name'] }}</td>
                        <td class="num">{{ $eq['quantity'] ?? 1 }}</td>
                        <td class="num">Rp {{ number_format($eq['unit_rate'] ?? $eq['total_cost'], 0, ',', '.') }}</td>
                        <td>{{ $eq['start_date'] ?? '-' }}</td>
                        <td>{{ $eq['end_date'] ?? '-' }}</td>
                        <td class="num"><strong>Rp {{ number_format($eq['total_cost'], 0, ',', '.') }}</strong></td>
                        <td class="num pos">Rp {{ number_format($eq['paid_in_period'] ?? 0, 0, ',', '.') }}</td>
                        <td class="num neg">Rp {{ number_format($eq['remaining_amount'] ?? 0, 0, ',', '.') }}</td>
                        <td class="ctr"><span class="pill">{{ $eq['status_label'] ?? $eq['status'] }}</span></td>
                    </tr>
                @empty
                    <tr><td colspan="10" class="empty-row">Tidak ada data sewa alat pada periode ini.</td></tr>
                @endforelse
            </tbody>
        </table>

    @else
        {{-- OVERVIEW & PNL --}}
        <table class="kpi-table">
            <tr>
                <td style="width: 33.33%;">
                    <div class="kpi-label">Pendapatan Periode Ini</div>
                    <div class="kpi-value pos">Rp {{ number_format($report['current']['total_revenue'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Nilai kontrak Rp {{ number_format($report['contract_value'], 0, ',', '.') }}</div>
                </td>
                <td style="width: 33.33%;">
                    <div class="kpi-label">Total Biaya (incl. PPh)</div>
                    <div class="kpi-value neg">Rp {{ number_format($report['current']['total_expenses'], 0, ',', '.') }}</div>
                    <div class="kpi-sub">Biaya/Kontrak {{ $report['cost_to_contract_percent'] }}%</div>
                </td>
                <td style="width: 33.33%;">
                    <div class="kpi-label">Laba / Rugi Bersih ({{ $report['margin_percent'] }}%)</div>
                    <div class="kpi-value {{ $report['current']['net_profit'] >= 0 ? 'pos' : 'neg' }}">
                        Rp {{ number_format($report['current']['net_profit'], 0, ',', '.') }}
                    </div>
                    <div class="kpi-sub">Margin periode berjalan</div>
                </td>
            </tr>
        </table>

        <div class="section-title">{{ $section === 'overview' ? 'Ringkasan Keuangan Proyek' : 'Laporan Laba Rugi Komparatif' }}</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th>Keterangan</th>
                    <th class="num" style="width: 112px;">Periode Ini</th>
                    @if ($section === 'pnl')
                        <th class="num" style="width: 112px;">Periode Lalu</th>
                        <th class="num" style="width: 82px;">Perubahan</th>
                    @endif
                </tr>
            </thead>
            <tbody>
                <tr class="group"><td colspan="{{ $section === 'pnl' ? 4 : 2 }}">Pendapatan</td></tr>
                <tr>
                    <td>{{ $project->name }} (Termin Klien)</td>
                    <td class="num">Rp {{ number_format($report['current']['pembayaran_klien'], 0, ',', '.') }}</td>
                    @if ($section === 'pnl')
                        <td class="num">Rp {{ number_format($report['previous']['pembayaran_klien'], 0, ',', '.') }}</td>
                        <td class="num">-</td>
                    @endif
                </tr>
                @if ($report['current']['other_income'] > 0 || $report['previous']['other_income'] > 0)
                    <tr>
                        <td>Pendapatan Lainnya</td>
                        <td class="num">Rp {{ number_format($report['current']['other_income'], 0, ',', '.') }}</td>
                        @if ($section === 'pnl')
                            <td class="num">Rp {{ number_format($report['previous']['other_income'], 0, ',', '.') }}</td>
                            <td class="num">-</td>
                        @endif
                    </tr>
                @endif
                <tr class="total">
                    <td>Total Pendapatan</td>
                    <td class="num pos">Rp {{ number_format($report['current']['total_revenue'], 0, ',', '.') }}</td>
                    @if ($section === 'pnl')
                        <td class="num">Rp {{ number_format($report['previous']['total_revenue'], 0, ',', '.') }}</td>
                        <td class="num">{{ $report['deltas']['total_revenue'] !== null ? $report['deltas']['total_revenue'].'%' : 'Baru' }}</td>
                    @endif
                </tr>

                <tr class="group"><td colspan="{{ $section === 'pnl' ? 4 : 2 }}">Biaya Operasional &amp; Pajak</td></tr>
                @foreach ([
                    ['Pembelian Material', 'pembelian_material'],
                    ['Gaji & Upah', 'gaji_upah'],
                    ['Subkontraktor', 'subkon'],
                    ['Alat Berat / Sewa Alat', 'sewa_alat'],
                    ['Operasional & Lainnya', 'operasional'],
                    ['PPh 4(2) Final ('.$report['pph_rate'].'%)', 'pph_final'],
                ] as [$lbl, $key])
                    <tr>
                        <td>{{ $lbl }}</td>
                        <td class="num">Rp {{ number_format($report['current'][$key], 0, ',', '.') }}</td>
                        @if ($section === 'pnl')
                            <td class="num">Rp {{ number_format($report['previous'][$key], 0, ',', '.') }}</td>
                            <td class="num">{{ $report['deltas'][$key] !== null ? $report['deltas'][$key].'%' : '-' }}</td>
                        @endif
                    </tr>
                @endforeach
                <tr class="total">
                    <td>Total Biaya</td>
                    <td class="num neg">Rp {{ number_format($report['current']['total_expenses'], 0, ',', '.') }}</td>
                    @if ($section === 'pnl')
                        <td class="num">Rp {{ number_format($report['previous']['total_expenses'], 0, ',', '.') }}</td>
                        <td class="num">{{ $report['deltas']['total_expenses'] !== null ? $report['deltas']['total_expenses'].'%' : '-' }}</td>
                    @endif
                </tr>
                <tr class="total">
                    <td>LABA / RUGI BERSIH</td>
                    <td class="num {{ $report['current']['net_profit'] >= 0 ? 'pos' : 'neg' }}">Rp {{ number_format($report['current']['net_profit'], 0, ',', '.') }}</td>
                    @if ($section === 'pnl')
                        <td class="num">Rp {{ number_format($report['previous']['net_profit'], 0, ',', '.') }}</td>
                        <td class="num">{{ $report['deltas']['net_profit'] !== null ? $report['deltas']['net_profit'].'%' : '-' }}</td>
                    @endif
                </tr>
            </tbody>
        </table>

        @if (! empty($report['outstanding_liabilities']['items']))
            <div class="section-title">Hutang Outstanding (Snapshot Saat Ini)</div>
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Kategori / Referensi</th>
                        <th class="num" style="width: 120px;">Sisa Kewajiban</th>
                    </tr>
                </thead>
                <tbody>
                    @if ($section === 'pnl' && ! empty($report['outstanding_liabilities']['by_category']))
                        @foreach ($report['outstanding_liabilities']['by_category'] as $grp)
                            <tr>
                                <td>{{ $grp['label'] }} ({{ $grp['count'] }})</td>
                                <td class="num neg">Rp {{ number_format($grp['amount'], 0, ',', '.') }}</td>
                            </tr>
                        @endforeach
                    @else
                        @foreach ($report['outstanding_liabilities']['items'] as $liab)
                            <tr>
                                <td><strong>{{ $liab['ref_no'] }}</strong> &middot; {{ $liab['counterparty'] }} (JT: {{ $liab['due_date'] }})</td>
                                <td class="num neg">Rp {{ number_format($liab['remaining_amount'], 0, ',', '.') }}</td>
                            </tr>
                        @endforeach
                    @endif
                    <tr class="total">
                        <td>TOTAL HUTANG OUTSTANDING</td>
                        <td class="num neg">Rp {{ number_format($report['outstanding_liabilities']['total'], 0, ',', '.') }}</td>
                    </tr>
                </tbody>
            </table>
        @endif
    @endif

    {{-- Pengesahan Founder + Cap Resmi --}}
    <table style="margin-top: 24px; page-break-inside: avoid;">
        <tr>
            <td style="width: 58%; vertical-align: bottom; font-size: 8px; color: #64748b;">
                Laporan internal ini diterbitkan oleh <strong>RIM Projects (Divisi Konstruksi)</strong>.
            </td>
            <td style="width: 42%; vertical-align: bottom; text-align: center; font-size: 9px; color: #334155;">
                Bandung, {{ now()->format('d M Y') }}<br>
                <strong>FOUNDER</strong><br>
                <div style="display: inline-block; position: relative; height: 80px; width: 156px; margin: 4px 0 2px;">
                    @if (! empty($stampDataUri))
                        <img src="{{ $stampDataUri }}" alt="Cap RIM Projects" style="position: absolute; left: 22px; top: 11px; width: 112px; height: 58px; opacity: 0.72;">
                    @endif
                    @if (! empty($signatureDataUri))
                        <img src="{{ $signatureDataUri }}" alt="TTD Rahman Hakim" style="position: absolute; left: 50px; top: 1px; width: 56px; height: 78px;">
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
