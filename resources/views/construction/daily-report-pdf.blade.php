<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Daily Report (LHP) — {{ $report->ref_no }}</title>
    <style>
        @page { margin: 12mm 12mm 16mm 12mm; }
        body { font-family: Helvetica, Arial, sans-serif; color: #1f2937; font-size: 9.5px; line-height: 1.45; }
        table { width: 100%; border-collapse: collapse; }
        .header-table td { vertical-align: middle; }
        .company-name { font-size: 13.5px; font-weight: bold; color: #0f172a; letter-spacing: 0.3px; }
        .company-address { font-size: 8.5px; color: #475569; margin-top: 1px; }
        .company-phone { font-size: 8.5px; color: #334155; text-align: right; }
        .header-divider { border-top: 1px solid #cbd5e1; margin: 10px 0 14px; }
        .doc-title { font-size: 12px; font-weight: bold; color: #0f172a; }
        .doc-sub { font-size: 8.8px; color: #475569; margin-top: 2px; }
        .kpi-grid { margin-top: 12px; margin-bottom: 16px; border-collapse: separate; border-spacing: 7px 0; margin-left: -7px; margin-right: -7px; width: calc(100% + 14px); }
        .kpi-card { border: 1px solid #e2e8f0; border-radius: 6px; padding: 9px 11px; vertical-align: top; background: #ffffff; width: 33.33%; }
        .kpi-label { font-size: 7px; font-weight: bold; color: #64748b; letter-spacing: 0.6px; text-transform: uppercase; }
        .kpi-value { font-size: 10px; font-weight: bold; color: #0f172a; margin-top: 4px; }
        .att-mini td { padding-right: 10px; vertical-align: top; width: auto; }
        .att-num { font-size: 10px; font-weight: bold; color: #0f172a; }
        .att-lbl { font-size: 6.5px; color: #64748b; text-transform: uppercase; letter-spacing: 0.4px; }
        .section-bar td { padding-bottom: 6px; vertical-align: middle; }
        .section-accent { border-left: 2.5px solid #0f172a; padding-left: 6px; font-size: 8.2px; font-weight: bold; letter-spacing: 0.6px; color: #0f172a; text-transform: uppercase; }
        .count-pill { display: inline-block; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 8px; padding: 1.5px 7px; font-size: 7.5px; color: #475569; font-weight: bold; }
        .item-card { border: 1px solid #e2e8f0; border-radius: 6px; margin-bottom: 9px; page-break-inside: avoid; }
        .item-header { background: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 7px 10px; }
        .item-num { display: inline-block; width: 17px; height: 17px; line-height: 17px; text-align: center; border-radius: 9px; background: #e2e8f0; color: #334155; font-size: 8px; font-weight: bold; margin-right: 7px; }
        .item-title { font-size: 9.5px; font-weight: bold; color: #0f172a; }
        .item-meta { font-size: 7.8px; color: #64748b; margin-top: 2px; margin-left: 24px; }
        .item-body td { width: 50%; padding: 8px 10px; vertical-align: top; }
        .slot-label { font-size: 7px; font-weight: bold; letter-spacing: 0.5px; color: #475569; text-transform: uppercase; margin-bottom: 5px; }
        .dot-before { display: inline-block; width: 6px; height: 6px; border-radius: 3px; background: #cbd5e1; margin-right: 4px; vertical-align: middle; }
        .dot-after { display: inline-block; width: 6px; height: 6px; border-radius: 3px; background: #0f172a; margin-right: 4px; vertical-align: middle; }
        .photo-thumb { width: 112px; height: 92px; object-fit: cover; border-radius: 4px; border: 1px solid #e2e8f0; margin: 0 5px 5px 0; }
        .purchase-table { border: 1px solid #e2e8f0; border-radius: 6px; margin-bottom: 12px; }
        .purchase-table th { background: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 6px 9px; font-size: 7.2px; font-weight: bold; letter-spacing: 0.5px; color: #64748b; text-transform: uppercase; text-align: left; }
        .purchase-table td { padding: 7px 9px; border-top: 1px solid #f1f5f9; font-size: 8.8px; color: #1e293b; }
        .text-section { margin-top: 12px; page-break-inside: avoid; }
        .text-section-head { font-size: 7.8px; font-weight: bold; letter-spacing: 0.6px; color: #334155; text-transform: uppercase; border-bottom: 1px solid #0f172a; padding-bottom: 3px; margin-bottom: 7px; }
        .quote-line { border-left: 2px solid #cbd5e1; padding: 2px 0 2px 8px; font-size: 9px; color: #334155; }
        .reporter-row { border-top: 1px solid #e2e8f0; margin-top: 16px; padding-top: 10px; }
        .avatar-circle { display: inline-block; width: 20px; height: 20px; line-height: 20px; text-align: center; border-radius: 10px; border: 1px solid #cbd5e1; background: #f8fafc; color: #475569; font-size: 7px; font-weight: bold; margin-right: 6px; vertical-align: middle; }
        .footer { position: fixed; bottom: -10mm; left: 0; right: 0; border-top: 1px solid #e2e8f0; padding-top: 4px; font-size: 7.2px; color: #94a3b8; }
    </style>
</head>
<body>
    @php
        $presentTotal = ($snapshot['attendance']['present_count'] ?? 0) + ($snapshot['attendance']['half_day_count'] ?? 0);
        $sickTotal = $snapshot['attendance']['sick_count'] ?? 0;
        $permitTotal = $snapshot['attendance']['permit_count'] ?? 0;
        $absentTotal = $snapshot['attendance']['absent_count'] ?? 0;
        $workItems = is_array($report->work_items) ? array_values($report->work_items) : [];
        $purchaseInvoices = $snapshot['purchases']['invoices'] ?? [];
        $reporterName = $report->creator?->name ?? 'Admin Konstruksi';
        $initials = collect(explode(' ', trim($reporterName)))
            ->filter()
            ->take(2)
            ->map(fn ($w) => mb_strtoupper(mb_substr($w, 0, 1)))
            ->implode('');
        $photosByItem = [];
        $generalPhotos = [];
        foreach ($embeddedPhotos as $ph) {
            if ($ph['work_item_index'] !== null && isset($workItems[(int) $ph['work_item_index']])) {
                $photosByItem[(int) $ph['work_item_index']][] = $ph;
            } else {
                $generalPhotos[] = $ph;
            }
        }
    @endphp

    <div class="footer">
        <table>
            <tr>
                <td>Daily Report (LHP) &middot; {{ $project->resolvedProjectCode() }} — {{ $project->name }}</td>
                <td style="text-align: right;">{{ $report->ref_no }}</td>
            </tr>
        </table>
    </div>

    <!-- Header -->
    <table class="header-table">
        <tr>
            <td style="width: 48px;">
                @if ($logoDataUri)
                    <img src="{{ $logoDataUri }}" alt="RIM Projects" style="height: 28px; width: auto;">
                @else
                    <strong style="font-size: 13px; color: #0f2744;">RIM</strong>
                @endif
            </td>
            <td>
                <div class="company-name">RIM PROJECTS</div>
                <div class="company-address">Jl Edelweiss II Blok D2 -04, Komplek Permata Biru, Kel. Cinunuk, Kec. Cileunyi, Kab. Bandung</div>
            </td>
            <td class="company-phone" style="width: 110px;">
                082118570531
            </td>
        </tr>
    </table>

    <div class="header-divider"></div>

    <!-- Title -->
    <div>
        <div class="doc-title">Daily Report (LHP)</div>
        <div class="doc-sub">{{ $project->resolvedProjectCode() }} — {{ $project->name }}</div>
    </div>

    <!-- 3 KPI Cards -->
    <table class="kpi-grid">
        <tr>
            <td class="kpi-card">
                <div class="kpi-label">TANGGAL</div>
                <div class="kpi-value">{{ $reportDateLong }}</div>
            </td>
            <td class="kpi-card">
                <div class="kpi-label">CUACA</div>
                <div class="kpi-value">{{ $weatherLabel }}</div>
            </td>
            <td class="kpi-card">
                <div class="kpi-label">KEHADIRAN</div>
                <table class="att-mini" style="margin-top: 4px; width: auto;">
                    <tr>
                        <td>
                            <div class="att-num">{{ $presentTotal }}</div>
                            <div class="att-lbl">HADIR</div>
                        </td>
                        <td>
                            <div class="att-num">{{ $sickTotal }}</div>
                            <div class="att-lbl">SAKIT</div>
                        </td>
                        <td>
                            <div class="att-num">{{ $permitTotal }}</div>
                            <div class="att-lbl">IZIN</div>
                        </td>
                        <td>
                            <div class="att-num">{{ $absentTotal }}</div>
                            <div class="att-lbl">ALPA</div>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    <!-- PEKERJAAN -->
    <table class="section-bar">
        <tr>
            <td><span class="section-accent">PEKERJAAN</span></td>
            <td style="text-align: right;">
                <span class="count-pill">{{ count($workItems) > 0 ? count($workItems) : 1 }} item</span>
            </td>
        </tr>
    </table>

    @if (count($workItems) > 0)
        @foreach ($workItems as $idx => $wi)
            @php
                $itemPhotos = $photosByItem[$idx] ?? [];
                $beforePhotos = array_values(array_filter($itemPhotos, fn ($p) => $p['type'] === 'before'));
                $afterPhotos = array_values(array_filter($itemPhotos, fn ($p) => $p['type'] !== 'before'));
            @endphp
            <div class="item-card">
                <div class="item-header">
                    <span class="item-num">{{ $idx + 1 }}</span>
                    <span class="item-title">{{ $wi['title'] ?? '-' }}</span>
                    @if (! empty($wi['area']) || ! empty($wi['volume']))
                        <div class="item-meta">
                            {{ trim(($wi['area'] ?? '').(! empty($wi['area']) && ! empty($wi['volume']) ? ' · ' : '').($wi['volume'] ?? '')) }}
                        </div>
                    @endif
                </div>
                <table class="item-body">
                    <tr>
                        <td style="border-right: 1px solid #f1f5f9;">
                            <div class="slot-label"><span class="dot-before"></span>SEBELUM</div>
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
                            <div class="slot-label"><span class="dot-after"></span>SESUDAH</div>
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
            </div>
        @endforeach
    @else
        <div class="item-card">
            <div class="item-header">
                <span class="item-num">1</span>
                <span class="item-title">{{ $report->work_summary }}</span>
            </div>
            <div style="padding: 8px 10px; color: #64748b; font-size: 8.8px;">Progres Fisik: {{ $report->progress_percent ?? $project->progress_percent }}%</div>
        </div>
    @endif

    @if (count($generalPhotos) > 0)
        <div class="item-card">
            <div class="item-header">
                <span class="item-title">Dokumentasi Umum</span>
            </div>
            <div style="padding: 8px 10px;">
                @foreach ($generalPhotos as $gp)
                    @if (! empty($gp['data_uri']))
                        <img src="{{ $gp['data_uri'] }}" alt="{{ $gp['caption'] ?? 'Foto Lapangan' }}" class="photo-thumb">
                    @endif
                @endforeach
            </div>
        </div>
    @endif

    {{-- Purchase summary is rendered for the internal company version only --}}
    @if (! $isClientVersion)
        <table class="section-bar" style="margin-top: 12px;">
            <tr>
                <td><span class="section-accent">PEMBELIAN MATERIAL</span></td>
                <td style="text-align: right;">
                    <span class="count-pill">{{ count($purchaseInvoices) }} nota</span>
                </td>
            </tr>
        </table>
        <table class="purchase-table">
            <thead>
                <tr>
                    <th>SUPLIER</th>
                    <th style="width: 120px;">NO. NOTA</th>
                    <th style="width: 80px;">STATUS</th>
                    <th style="width: 110px; text-align: right;">TOTAL</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($purchaseInvoices as $inv)
                    <tr>
                        <td>{{ $inv['supplier_name'] ?? '-' }}</td>
                        <td>{{ ! empty($inv['invoice_number']) ? $inv['invoice_number'] : '—' }}</td>
                        <td>{{ ($inv['payment_type'] ?? 'cash') === 'credit' ? 'Tempo' : 'Paid' }}</td>
                        <td style="text-align: right;"><strong>Rp {{ number_format((int) ($inv['total_amount'] ?? 0), 0, ',', '.') }}</strong></td>
                    </tr>
                @empty
                    <tr>
                        <td colspan="4" style="text-align: center; color: #94a3b8; padding: 10px;">Tidak ada pembelian material tercatat pada tanggal ini.</td>
                    </tr>
                @endforelse
            </tbody>
        </table>
    @endif

    <!-- KENDALA -->
    <div class="text-section">
        <div class="text-section-head">KENDALA</div>
        <div class="quote-line">{!! $report->issues ? nl2br(e($report->issues)) : '—' !!}</div>
    </div>

    <!-- CATATAN -->
    <div class="text-section">
        <div class="text-section-head">CATATAN</div>
        <div class="quote-line">{!! $report->tomorrow_plan ? nl2br(e($report->tomorrow_plan)) : '—' !!}</div>
    </div>

    <!-- PENGINPUT & PENGESAHAN FOUNDER -->
    <table class="reporter-row" style="page-break-inside: avoid;">
        <tr>
            <td style="vertical-align: bottom; width: 55%;">
                <span class="avatar-circle">{{ $initials ?: 'RK' }}</span>
                <span style="font-size: 8.8px; color: #64748b;">Penginput:</span>
                <strong style="font-size: 8.8px; color: #0f172a;">{{ $reporterName }}</strong>
            </td>
            <td style="vertical-align: bottom; width: 45%; text-align: center; font-size: 9.2px; color: #334155;">
                <strong>FOUNDER</strong><br>
                <div style="display: inline-block; position: relative; height: 82px; width: 160px; margin: 4px 0 2px;">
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
