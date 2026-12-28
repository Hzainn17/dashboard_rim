<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>{{ $periodTitle }}</title>
    <style>
        @page { margin: 13mm 12mm 16mm 12mm; }
        body { font-family: Helvetica, Arial, sans-serif; color: #1f2937; font-size: 9.2px; line-height: 1.42; }
        table { width: 100%; border-collapse: collapse; }
        .page-break { page-break-before: always; }
        .header-table td { vertical-align: middle; }
        .company-name { font-size: 13px; font-weight: bold; color: #0f2744; letter-spacing: 0.3px; }
        .company-address { font-size: 8.2px; color: #475569; margin-top: 1px; }
        .company-phone { font-size: 8.2px; color: #334155; text-align: right; }
        .divider-navy { border-top: 2.2px solid #0f2744; margin: 9px 0 1px; }
        .divider-amber { border-top: 1px solid #d97706; margin: 0 0 12px; }
        .doc-title { font-size: 14px; font-weight: bold; color: #0f2744; }
        .doc-sub { font-size: 8.8px; color: #475569; margin-top: 2px; }
        .meta-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 5px; padding: 8px 11px; margin-top: 10px; }
        .meta-box td { padding: 2px 4px; font-size: 8.8px; vertical-align: top; }
        .meta-key { width: 105px; font-weight: bold; color: #475569; }
        .kpi-grid { margin-top: 11px; margin-bottom: 13px; border-collapse: separate; border-spacing: 6px 0; margin-left: -6px; margin-right: -6px; width: calc(100% + 12px); }
        .kpi-card { border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; vertical-align: top; background: #ffffff; width: 25%; }
        .kpi-label { font-size: 6.8px; font-weight: bold; color: #64748b; letter-spacing: 0.5px; text-transform: uppercase; }
        .kpi-value { font-size: 11.5px; font-weight: bold; color: #0f2744; margin-top: 3px; }
        .kpi-sub { font-size: 7.2px; color: #64748b; margin-top: 2px; }
        .spend-strip { background: #fffbeb; border: 1px solid #fcd34d; border-left: 3px solid #d97706; border-radius: 5px; padding: 7px 10px; margin-bottom: 12px; font-size: 8.8px; color: #92400e; }
        .section-title { border-left: 2.5px solid #0f2744; padding-left: 6px; font-size: 8.3px; font-weight: bold; letter-spacing: 0.5px; color: #0f2744; text-transform: uppercase; margin: 12px 0 6px; }
        .recap-table { border: 1px solid #cbd5e1; margin-bottom: 12px; }
        .recap-table th { background: #0f2744; color: #ffffff; padding: 6px 7px; font-size: 7.4px; text-transform: uppercase; letter-spacing: 0.3px; text-align: left; }
        .recap-table td { padding: 6px 7px; border-top: 1px solid #e2e8f0; font-size: 8.2px; vertical-align: top; }
        .day-banner { background: #f2f6fb; border: 1px solid #cbd5e1; border-left: 3.5px solid #0f2744; border-radius: 4px; padding: 6px 10px; margin: 14px 0 7px; page-break-after: avoid; }
        .day-title { font-size: 9.2px; font-weight: bold; color: #0f2744; text-transform: uppercase; letter-spacing: 0.4px; }
        .day-meta { font-size: 8px; color: #475569; margin-top: 1px; }
        .item-card { border: 1px solid #e2e8f0; border-radius: 5px; margin-bottom: 7px; page-break-inside: avoid; }
        .item-header { background: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 5px 9px; }
        .item-num { display: inline-block; width: 15px; height: 15px; line-height: 15px; text-align: center; border-radius: 8px; background: #e2e8f0; color: #334155; font-size: 7.5px; font-weight: bold; margin-right: 5px; }
        .item-title { font-size: 8.8px; font-weight: bold; color: #0f172a; }
        .item-body td { width: 50%; padding: 6px 9px; vertical-align: top; }
        .slot-label { font-size: 6.6px; font-weight: bold; letter-spacing: 0.5px; color: #475569; text-transform: uppercase; margin-bottom: 4px; }
        .photo-thumb { width: 98px; height: 78px; object-fit: cover; border-radius: 3px; border: 1px solid #e2e8f0; margin: 0 4px 4px 0; }
        .mini-table { border: 1px solid #e2e8f0; margin-top: 5px; margin-bottom: 6px; page-break-inside: avoid; }
        .mini-table th { background: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 4px 7px; font-size: 6.9px; text-transform: uppercase; color: #64748b; text-align: left; }
        .mini-table td { padding: 4px 7px; border-top: 1px solid #f1f5f9; font-size: 7.9px; }
        .note-strip { font-size: 8px; color: #334155; margin-top: 4px; padding: 4px 8px; background: #f8fafc; border-left: 2px solid #cbd5e1; }
        .sig-table { margin-top: 22px; page-break-inside: avoid; }
        .sig-box { text-align: center; font-size: 9px; color: #334155; }
        .footer { position: fixed; bottom: -10mm; left: 0; right: 0; border-top: 1px solid #e2e8f0; padding-top: 4px; font-size: 7px; color: #94a3b8; }
        .empty-state { border: 1px dashed #cbd5e1; border-radius: 6px; padding: 24px; text-align: center; color: #64748b; font-size: 10px; margin-top: 20px; }
    </style>
</head>
<body>
    <div class="footer">
        <table>
            <tr>
                <td>{{ $periodTitle }} &middot; RIM Projects (Divisi Konstruksi)</td>
                <td style="text-align: right;">Dicetak {{ $generatedDateLong }}</td>
            </tr>
        </table>
    </div>

    @if (empty($groups))
        <div class="empty-state">
            Tidak ada Laporan Harian Proyek (LHP) pada rentang tanggal dan proyek yang dipilih.
        </div>
    @else
        @foreach ($groups as $gIdx => $group)
            <div class="{{ $gIdx > 0 ? 'page-break' : '' }}">
                <!-- Executive Summary Header -->
                <table class="header-table">
                    <tr>
                        <td style="width: 44px;">
                            @if ($logoDataUri)
                                <img src="{{ $logoDataUri }}" alt="RIM Projects" style="height: 28px; width: auto;">
                            @else
                                <strong style="font-size: 12px; color: #0f2744;">RIM</strong>
                            @endif
                        </td>
                        <td>
                            <div class="company-name">RIM PROJECTS</div>
                            <div class="company-address">Jl Edelweiss II Blok D2 -04, Komplek Permata Biru, Kel. Cinunuk, Kec. Cileunyi, Kab. Bandung</div>
                        </td>
                        <td class="company-phone" style="width: 105px;">082118570531</td>
                    </tr>
                </table>

                <div class="divider-navy"></div>
                <div class="divider-amber"></div>

                <div class="doc-title">{{ $periodTitle }}</div>
                <div class="doc-sub">Periode: <strong>{{ $group['date_range_label'] }}</strong></div>

                <div class="meta-box">
                    <table>
                        <tr>
                            <td class="meta-key">PROYEK</td>
                            <td style="width: 44%;">: <strong>{{ $group['project_name'] }}</strong> ({{ $group['project_code'] }})</td>
                            <td class="meta-key">KLIEN</td>
                            <td>: <strong>{{ $group['client_name'] }}</strong></td>
                        </tr>
                        <tr>
                            <td class="meta-key">LOKASI</td>
                            <td>: {{ $group['location'] }}</td>
                            <td class="meta-key">TANGGAL CETAK</td>
                            <td>: {{ $generatedDateLong }}</td>
                        </tr>
                    </table>
                </div>

                <!-- 4 KPI Cards -->
                <table class="kpi-grid">
                    <tr>
                        <td class="kpi-card">
                            <div class="kpi-label">HARI DILAPORKAN</div>
                            <div class="kpi-value">{{ $group['total_reports'] }} Hari</div>
                            <div class="kpi-sub">Rata-rata {{ $group['avg_workers_present'] }} pekerja/hari</div>
                        </td>
                        <td class="kpi-card">
                            <div class="kpi-label">REKAP CUACA</div>
                            <div class="kpi-value" style="font-size: 9.5px;">{{ $group['weather_summary'] ?: '-' }}</div>
                            <div class="kpi-sub">Ringkasan kondisi lapangan</div>
                        </td>
                        <td class="kpi-card">
                            <div class="kpi-label">PEKERJAAN &amp; FOTO</div>
                            <div class="kpi-value">{{ $group['total_work_items'] }} Item</div>
                            <div class="kpi-sub">{{ $group['total_photos'] }} foto dokumentasi</div>
                        </td>
                        <td class="kpi-card">
                            <div class="kpi-label">PROGRES FISIK</div>
                            <div class="kpi-value">{{ $group['progress_percent'] }}%</div>
                            <div class="kpi-sub">Update terakhir periode</div>
                        </td>
                    </tr>
                </table>

                @if (! $isClientVersion && $group['total_purchases_count'] > 0)
                    <div class="spend-strip">
                        <strong>Total Pembelian Material Periode Ini:</strong>
                        {{ $group['total_purchases_count'] }} nota tercatat &middot;
                        <strong>Rp {{ number_format($group['total_purchases_spend'], 0, ',', '.') }}</strong>
                    </div>
                @endif

                <!-- Chronological Recap Table -->
                <div class="section-title">Ringkasan Kronologis Periode</div>
                <table class="recap-table">
                    <thead>
                        <tr>
                            <th style="width: 24px;">No</th>
                            <th style="width: 82px;">Tanggal</th>
                            <th style="width: 66px;">Cuaca</th>
                            <th style="width: 48px; text-align: center;">Pekerja</th>
                            <th>Ringkasan Pekerjaan</th>
                            <th style="width: 96px;">Kendala</th>
                            @if (! $isClientVersion)
                                <th style="width: 78px; text-align: right;">Belanja</th>
                            @endif
                        </tr>
                    </thead>
                    <tbody>
                        @foreach ($group['entries'] as $rIdx => $entry)
                            <tr>
                                <td>{{ $rIdx + 1 }}</td>
                                <td>
                                    <strong>{{ $entry['date_short'] }}</strong><br>
                                    <span style="color: #64748b; font-size: 7.4px;">{{ $entry['day_name'] }}</span>
                                </td>
                                <td>{{ $entry['weather_label'] }}</td>
                                <td style="text-align: center;">{{ $entry['workers_present'] }}</td>
                                <td>
                                    @if (count($entry['work_items']) > 0)
                                        @foreach ($entry['work_items'] as $wIdx => $wi)
                                            <div>{{ $wIdx + 1 }}. {{ $wi['title'] ?? '-' }}</div>
                                        @endforeach
                                    @else
                                        {!! nl2br(e($entry['work_summary'])) !!}
                                    @endif
                                </td>
                                <td style="color: #475569;">{{ $entry['issues'] ?: '—' }}</td>
                                @if (! $isClientVersion)
                                    <td style="text-align: right;">
                                        {{ $entry['purchases_spend'] > 0 ? 'Rp '.number_format($entry['purchases_spend'], 0, ',', '.') : '—' }}
                                    </td>
                                @endif
                            </tr>
                        @endforeach
                    </tbody>
                </table>

                <!-- Daily Detail Breakdown -->
                <div class="section-title" style="page-break-before: always; margin-top: 0;">
                    Rincian Harian &amp; Dokumentasi — {{ $group['project_code'] }}
                </div>

                @foreach ($group['entries'] as $entry)
                    <div class="day-banner">
                        <table>
                            <tr>
                                <td>
                                    <div class="day-title">{{ $entry['day_name'] }}, {{ $entry['date_long'] }}</div>
                                    <div class="day-meta">
                                        {{ $entry['ref_no'] }} &middot; Cuaca: <strong>{{ $entry['weather_label'] }}</strong> &middot;
                                        Kehadiran: <strong>{{ $entry['workers_present'] }} Hadir</strong>
                                        ({{ $entry['attendance']['sick_count'] ?? 0 }} Sakit / {{ $entry['attendance']['permit_count'] ?? 0 }} Izin / {{ $entry['attendance']['absent_count'] ?? 0 }} Alpa)
                                    </div>
                                </td>
                                <td style="text-align: right; font-size: 7.8px; color: #64748b; width: 120px;">
                                    Penginput:<br>
                                    <strong style="color: #0f2744;">{{ $entry['reporter_name'] }}</strong>
                                </td>
                            </tr>
                        </table>
                    </div>

                    @php
                        $photosByItem = [];
                        $generalPhotos = [];
                        foreach ($entry['embedded_photos'] as $ph) {
                            if ($ph['work_item_index'] !== null && isset($entry['work_items'][(int) $ph['work_item_index']])) {
                                $photosByItem[(int) $ph['work_item_index']][] = $ph;
                            } else {
                                $generalPhotos[] = $ph;
                            }
                        }
                    @endphp

                    @if (count($entry['work_items']) > 0)
                        @foreach ($entry['work_items'] as $wIdx => $wi)
                            @php
                                $itemPhotos = $photosByItem[$wIdx] ?? [];
                                $beforePhotos = array_values(array_filter($itemPhotos, fn ($p) => $p['type'] === 'before'));
                                $afterPhotos = array_values(array_filter($itemPhotos, fn ($p) => $p['type'] !== 'before'));
                            @endphp
                            <div class="item-card">
                                <div class="item-header">
                                    <span class="item-num">{{ $wIdx + 1 }}</span>
                                    <span class="item-title">{{ $wi['title'] ?? '-' }}</span>
                                    @if (! empty($wi['area']) || ! empty($wi['volume']))
                                        <span style="font-size: 7.4px; color: #64748b; margin-left: 6px;">
                                            ({{ trim(($wi['area'] ?? '').(! empty($wi['area']) && ! empty($wi['volume']) ? ' · ' : '').($wi['volume'] ?? '')) }})
                                        </span>
                                    @endif
                                </div>
                                @if ($includePhotos && (count($beforePhotos) > 0 || count($afterPhotos) > 0))
                                    <table class="item-body">
                                        <tr>
                                            <td style="border-right: 1px solid #f1f5f9;">
                                                <div class="slot-label">SEBELUM</div>
                                                @if (count($beforePhotos) > 0)
                                                    @foreach ($beforePhotos as $bp)
                                                        @if (! empty($bp['data_uri']))
                                                            <img src="{{ $bp['data_uri'] }}" alt="Sebelum" class="photo-thumb">
                                                        @endif
                                                    @endforeach
                                                @else
                                                    <span style="color: #94a3b8;">—</span>
                                                @endif
                                            </td>
                                            <td>
                                                <div class="slot-label">SESUDAH</div>
                                                @if (count($afterPhotos) > 0)
                                                    @foreach ($afterPhotos as $ap)
                                                        @if (! empty($ap['data_uri']))
                                                            <img src="{{ $ap['data_uri'] }}" alt="Sesudah" class="photo-thumb">
                                                        @endif
                                                    @endforeach
                                                @else
                                                    <span style="color: #94a3b8;">—</span>
                                                @endif
                                            </td>
                                        </tr>
                                    </table>
                                @endif
                            </div>
                        @endforeach
                    @else
                        <div class="item-card">
                            <div style="padding: 6px 9px; font-size: 8.5px;">{!! nl2br(e($entry['work_summary'])) !!}</div>
                        </div>
                    @endif

                    @if ($includePhotos && count($generalPhotos) > 0)
                        <div class="item-card">
                            <div class="item-header"><span class="item-title">Dokumentasi Tambahan</span></div>
                            <div style="padding: 6px 9px;">
                                @foreach ($generalPhotos as $gp)
                                    @if (! empty($gp['data_uri']))
                                        <img src="{{ $gp['data_uri'] }}" alt="Foto" class="photo-thumb">
                                    @endif
                                @endforeach
                            </div>
                        </div>
                    @endif

                    @if (! $isClientVersion && count($entry['purchase_invoices']) > 0)
                        <table class="mini-table">
                            <thead>
                                <tr>
                                    <th>Suplier (Pembelian Material)</th>
                                    <th style="width: 100px;">No. Nota</th>
                                    <th style="width: 64px;">Status</th>
                                    <th style="width: 90px; text-align: right;">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                @foreach ($entry['purchase_invoices'] as $inv)
                                    <tr>
                                        <td>{{ $inv['supplier_name'] ?? '-' }}</td>
                                        <td>{{ ! empty($inv['invoice_number']) ? $inv['invoice_number'] : '—' }}</td>
                                        <td>{{ ($inv['payment_type'] ?? 'cash') === 'credit' ? 'Tempo' : 'Paid' }}</td>
                                        <td style="text-align: right;"><strong>Rp {{ number_format((int) ($inv['total_amount'] ?? 0), 0, ',', '.') }}</strong></td>
                                    </tr>
                                @endforeach
                            </tbody>
                        </table>
                    @endif

                    @if ($entry['issues'] || $entry['tomorrow_plan'])
                        <div class="note-strip">
                            @if ($entry['issues'])
                                <strong>Kendala:</strong> {{ $entry['issues'] }}
                            @endif
                            @if ($entry['issues'] && $entry['tomorrow_plan'])
                                &nbsp;&middot;&nbsp;
                            @endif
                            @if ($entry['tomorrow_plan'])
                                <strong>Catatan:</strong> {{ $entry['tomorrow_plan'] }}
                            @endif
                        </div>
                    @endif
                @endforeach

                <!-- Approval Signature Block -->
                <table class="sig-table">
                    <tr>
                        <td style="width: 45%; vertical-align: bottom;" class="sig-box">
                            Mengetahui,<br>
                            <strong>KLIEN / PEMILIK PROYEK</strong>
                            <div style="height: 68px;"></div>
                            <strong style="border-top: 1px solid #374151; padding-top: 4px; display: inline-block; min-width: 145px;">
                                {{ $group['client_name'] }}
                            </strong>
                        </td>
                        <td style="width: 10%;"></td>
                        <td style="width: 45%; vertical-align: bottom;" class="sig-box">
                            Bandung, {{ $generatedDateLong }}<br>
                            <strong>FOUNDER</strong><br>
                            <div style="display: inline-block; position: relative; height: 82px; width: 160px; margin: 6px 0 4px;">
                                @if (! empty($stampDataUri))
                                    <img src="{{ $stampDataUri }}" alt="Cap RIM Projects" style="position: absolute; left: 24px; top: 12px; width: 112px; height: 58px; opacity: 0.72;">
                                @endif
                                @if (! empty($signatureDataUri))
                                    <img src="{{ $signatureDataUri }}" alt="TTD Rahman Hakim" style="position: absolute; left: 52px; top: 1px; width: 57px; height: 80px;">
                                @endif
                            </div><br>
                            <strong style="border-top: 1px solid #374151; padding-top: 4px; display: inline-block; min-width: 145px;">
                                Rahman Hakim
                            </strong>
                        </td>
                    </tr>
                </table>
            </div>
        @endforeach
    @endif
</body>
</html>
