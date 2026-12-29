<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>{{ $periodTitle }}</title>
    <style>
        @page { margin: 0; }

        * { box-sizing: border-box; }
        body {
            font-family: Helvetica, Arial, sans-serif;
            color: #1f2937;
            font-size: 9.2px;
            line-height: 1.42;
            margin: 0;
            padding: 0;
        }
        table { width: 100%; border-collapse: collapse; }
        .page-break { page-break-before: always; }

        {{-- Full-bleed Cover Page matching RIM Projects reference PDF Page 1 --}}
        .cover-page {
            position: relative;
            width: 210mm;
            height: 296mm;
            overflow: hidden;
            background: #ffffff;
        }
        .cover-left-bar {
            position: absolute;
            top: 0;
            left: 12.5mm;
            width: 2.6mm;
            height: 168mm;
            background: #14171c;
            z-index: 3;
        }
        .cover-wave-img {
            position: absolute;
            top: 0;
            right: 0;
            width: 109.5mm;
            height: 296mm;
            z-index: 1;
        }
        .cover-brand {
            position: absolute;
            top: 21mm;
            left: 21mm;
            z-index: 5;
        }
        .cover-brand table { width: auto; }
        .cover-brand td { vertical-align: middle; }
        .cover-logo { height: 18mm; width: auto; display: block; }
        .cover-tagline {
            padding-left: 3.5mm;
            font-size: 11px;
            font-weight: bold;
            color: #111317;
            line-height: 1.18;
        }
        .cover-title-block {
            position: absolute;
            top: 105mm;
            left: 21mm;
            width: 148mm;
            z-index: 5;
        }
        .cover-title {
            font-size: 56px;
            font-weight: bold;
            color: #111317;
            line-height: 0.9;
            letter-spacing: -2px;
        }
        .cover-subtitle {
            margin-top: 5mm;
            font-size: 15px;
            font-weight: bold;
            color: #1e2024;
            letter-spacing: 0.2px;
            text-transform: uppercase;
        }
        .cover-footer {
            position: absolute;
            bottom: 22mm;
            left: 21mm;
            z-index: 5;
        }
        .cover-week {
            font-size: 13.5px;
            font-weight: bold;
            color: #1e2024;
            text-transform: uppercase;
            line-height: 1.32;
            letter-spacing: 0.2px;
        }
        .cover-dates {
            font-size: 13.5px;
            font-weight: bold;
            color: #1e2024;
            text-transform: uppercase;
            line-height: 1.32;
            letter-spacing: 0.2px;
        }

        {{-- Middle LHP Pages matching clean Holsite Daily Report layout --}}
        .lhp-page {
            padding: 12mm 12mm 14mm 12mm;
            background: #ffffff;
            page-break-before: always;
        }
        .lhp-header td { vertical-align: middle; }
        .company-name { font-size: 13px; font-weight: bold; color: #0f172a; letter-spacing: 0.3px; }
        .company-address { font-size: 8.2px; color: #475569; margin-top: 1px; }
        .company-phone { font-size: 8.2px; color: #334155; text-align: right; }
        .header-divider { border-top: 1px solid #cbd5e1; margin: 9px 0 13px; }
        .doc-title { font-size: 11.5px; font-weight: bold; color: #0f172a; }
        .doc-sub { font-size: 8.6px; color: #475569; margin-top: 2px; }

        .kpi-grid {
            margin-top: 11px;
            margin-bottom: 14px;
            border-collapse: separate;
            border-spacing: 7px 0;
            margin-left: -7px;
            margin-right: -7px;
            width: calc(100% + 14px);
        }
        .kpi-card {
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 8px 10px;
            vertical-align: top;
            background: #ffffff;
            width: 33.33%;
        }
        .kpi-label { font-size: 6.8px; font-weight: bold; color: #64748b; letter-spacing: 0.5px; text-transform: uppercase; }
        .kpi-value { font-size: 9.8px; font-weight: bold; color: #0f172a; margin-top: 3px; }
        .att-mini td { padding-right: 10px; vertical-align: top; width: auto; }
        .att-num { font-size: 9.8px; font-weight: bold; color: #0f172a; }
        .att-lbl { font-size: 6.3px; color: #64748b; text-transform: uppercase; letter-spacing: 0.4px; }

        .section-bar td { padding-bottom: 6px; vertical-align: middle; }
        .section-accent {
            border-left: 2.5px solid #0f172a;
            padding-left: 6px;
            font-size: 8px;
            font-weight: bold;
            letter-spacing: 0.5px;
            color: #0f172a;
            text-transform: uppercase;
        }
        .count-pill {
            display: inline-block;
            background: #f1f5f9;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 1.5px 7px;
            font-size: 7.3px;
            color: #475569;
            font-weight: bold;
        }
        .item-card { border: 1px solid #e2e8f0; border-radius: 6px; margin-bottom: 8px; page-break-inside: avoid; }
        .item-header { background: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 6px 10px; }
        .item-num {
            display: inline-block;
            width: 16px;
            height: 16px;
            line-height: 16px;
            text-align: center;
            border-radius: 8px;
            background: #e2e8f0;
            color: #334155;
            font-size: 7.8px;
            font-weight: bold;
            margin-right: 6px;
        }
        .item-title { font-size: 9.2px; font-weight: bold; color: #0f172a; }
        .item-meta { font-size: 7.5px; color: #64748b; margin-top: 2px; margin-left: 22px; }
        .item-body td { width: 50%; padding: 7px 10px; vertical-align: top; }
        .slot-label {
            font-size: 6.8px;
            font-weight: bold;
            letter-spacing: 0.5px;
            color: #475569;
            text-transform: uppercase;
            margin-bottom: 4px;
        }
        .dot-before { display: inline-block; width: 6px; height: 6px; border-radius: 3px; background: #cbd5e1; margin-right: 4px; vertical-align: middle; }
        .dot-after { display: inline-block; width: 6px; height: 6px; border-radius: 3px; background: #0f172a; margin-right: 4px; vertical-align: middle; }
        .photo-thumb { width: 116px; height: 90px; object-fit: cover; border-radius: 5px; border: 1px solid #e2e8f0; margin: 0 5px 5px 0; }
        .photo-thumb-general { width: 148px; height: 112px; object-fit: cover; border-radius: 5px; border: 1px solid #e2e8f0; margin: 0 6px 6px 0; }
        .purchase-table { border: 1px solid #e2e8f0; margin-bottom: 10px; page-break-inside: avoid; }
        .purchase-table th {
            background: #f8fafc;
            border-bottom: 1px solid #e2e8f0;
            padding: 5px 9px;
            font-size: 7px;
            font-weight: bold;
            letter-spacing: 0.4px;
            color: #64748b;
            text-transform: uppercase;
            text-align: left;
        }
        .purchase-table td { padding: 6px 9px; border-top: 1px solid #f1f5f9; font-size: 8.4px; color: #1e293b; }
        .text-section { margin-top: 10px; page-break-inside: avoid; }
        .text-section-head {
            font-size: 7.6px;
            font-weight: bold;
            letter-spacing: 0.5px;
            color: #334155;
            text-transform: uppercase;
            border-bottom: 1px solid #0f172a;
            padding-bottom: 3px;
            margin-bottom: 6px;
        }
        .quote-line { border-left: 2px solid #cbd5e1; padding: 2px 0 2px 8px; font-size: 8.8px; color: #334155; }
        .reporter-row { border-top: 1px solid #e2e8f0; margin-top: 14px; padding-top: 8px; page-break-inside: avoid; }
        .avatar-circle {
            display: inline-block;
            width: 19px;
            height: 19px;
            line-height: 19px;
            text-align: center;
            border-radius: 10px;
            border: 1px solid #cbd5e1;
            background: #f8fafc;
            color: #475569;
            font-size: 6.8px;
            font-weight: bold;
            margin-right: 6px;
            vertical-align: middle;
        }
        .lhp-footer {
            border-top: 1px solid #e2e8f0;
            margin-top: 10px;
            padding-top: 4px;
            font-size: 7px;
            color: #94a3b8;
        }

        {{-- Last Page: daily report summary + Attachment Checklist + 3 Signatures --}}
        .summary-page {
            position: relative;
            width: 210mm;
            height: 296mm;
            overflow: hidden;
            background: #ffffff;
            page-break-before: always;
        }
        .summary-left-bar {
            position: absolute;
            top: 0;
            left: 12.5mm;
            width: 2.6mm;
            height: 220mm;
            background: #14171c;
            z-index: 3;
        }
        .summary-inner {
            position: relative;
            z-index: 4;
            padding: 20mm 15mm 12mm 21mm;
        }
        .summary-brand table { width: auto; }
        .summary-brand td { vertical-align: middle; }
        .summary-title-block { margin-top: 15mm; }
        .summary-title {
            font-size: 46px;
            font-weight: bold;
            color: #111317;
            line-height: 0.92;
            letter-spacing: -1.6px;
        }
        .summary-subtitle {
            margin-top: 4.5mm;
            font-size: 13.5px;
            font-weight: bold;
            color: #1e2024;
            text-transform: uppercase;
            letter-spacing: 0.2px;
        }
        .checklist-heading {
            margin-top: 11mm;
            margin-bottom: 3.5mm;
            font-size: 11px;
            font-weight: bold;
            color: #111317;
            text-transform: uppercase;
            letter-spacing: 0.3px;
        }
        .spend-strip {
            background: #fffbeb;
            border: 1px solid #fcd34d;
            border-left: 3px solid #d97706;
            border-radius: 4px;
            padding: 5px 9px;
            margin-bottom: 6px;
            font-size: 8.4px;
            color: #92400e;
        }
        .checklist-table {
            width: 100%;
            border-collapse: collapse;
            border: 1px solid #cbd5e1;
        }
        .checklist-table th {
            background: #1c2838;
            color: #ffffff;
            font-size: 9px;
            font-weight: bold;
            letter-spacing: 0.4px;
            text-transform: uppercase;
            padding: 8px 9px;
            text-align: center;
            border: 1px solid #1c2838;
        }
        .checklist-table th.col-notes { text-align: left; }
        .checklist-table td {
            border: 1px solid #cbd5e1;
            padding: 10px 9px;
            font-size: 9.2px;
            color: #111827;
            vertical-align: middle;
            text-align: center;
        }
        .checklist-table.compact td {
            padding: 5px 7px;
            font-size: 8px;
        }
        .checklist-table tbody tr:nth-child(even) td {
            background: #f8fafc;
        }
        .checklist-table td.col-notes {
            text-align: left;
            color: #1f2937;
            font-size: 8.6px;
        }
        .date-pill {
            display: inline-block;
            background: #f1f5f9;
            border: 1px solid #e2e8f0;
            border-radius: 9px;
            padding: 2px 9px;
            font-size: 8.4px;
            color: #1e293b;
            white-space: nowrap;
        }
        .status-check {
            font-family: "DejaVu Sans", sans-serif;
            font-size: 8.8px;
            color: #475569;
            white-space: nowrap;
        }
        .check-ring {
            display: inline-block;
            font-family: "DejaVu Sans", sans-serif;
            font-size: 8px;
            color: #0f766e;
            border: 1px solid #64748b;
            border-radius: 8px;
            width: 11px;
            height: 11px;
            line-height: 10px;
            text-align: center;
            margin-right: 3px;
            vertical-align: middle;
        }

        {{-- 3-Column Approval Signature Block --}}
        .summary-sig-wrap {
            position: absolute;
            bottom: 16mm;
            left: 16mm;
            right: 15mm;
            z-index: 5;
        }
        .summary-sig-table td {
            width: 33.33%;
            text-align: center;
            vertical-align: top;
            padding: 0 4px;
            font-size: 8.4px;
            color: #1e293b;
        }
        .sig-role-top {
            font-size: 8px;
            letter-spacing: 0.3px;
            color: #334155;
            text-transform: uppercase;
        }
        .sig-role-title {
            font-size: 8.4px;
            font-weight: bold;
            color: #0f172a;
            text-transform: uppercase;
            margin-top: 2px;
        }
        .sig-stage {
            position: relative;
            height: 76px;
            width: 150px;
            margin: 4px auto 4px;
        }
        .sig-name {
            font-size: 8.6px;
            font-weight: bold;
            color: #0f172a;
            text-transform: uppercase;
            text-decoration: underline;
            letter-spacing: 0.2px;
        }
        .empty-state {
            border: 1px dashed #cbd5e1;
            border-radius: 6px;
            padding: 24px;
            text-align: center;
            color: #64748b;
            font-size: 10px;
            margin: 30mm 20mm;
        }
    </style>
</head>
<body>
    @if (empty($groups))
        <div class="empty-state">
            Tidak ada Laporan Harian Proyek (LHP) pada rentang tanggal dan proyek yang dipilih.
        </div>
    @else
        @foreach ($groups as $gIdx => $group)
            @php
                $isCompactChecklist = count($group['entries']) > 8;
                $preparedName = $signers['prepared_by_name'] ?? 'Rindi Eka Putri';
                $approvedName = $signers['approved_by_name'] ?? 'Rahman Hakim';
                $checkedName = $signers['checked_by_name'] ?? 'Reza Hardi';
            @endphp

            {{-- PAGE 1: FULL-BLEED COVER PAGE --}}
            <div class="cover-page {{ $gIdx > 0 ? 'page-break' : '' }}">
                <div class="cover-left-bar"></div>

                @if (! empty($coverWaveDataUri))
                    <img src="{{ $coverWaveDataUri }}" alt="" class="cover-wave-img">
                @endif

                <div class="cover-brand">
                    <table>
                        <tr>
                            <td>
                                @if (! empty($logoDataUri))
                                    <img src="{{ $logoDataUri }}" alt="RIM Projects" class="cover-logo">
                                @else
                                    <strong style="font-size: 22px; color: #0f2744;">RIM PROJECTS</strong>
                                @endif
                            </td>
                            <td class="cover-tagline">
                                Consultant &amp; Contractor<br>Company
                            </td>
                        </tr>
                    </table>
                </div>

                <div class="cover-title-block">
                    <div class="cover-title">{{ $coverTitleLine1 }}<br>{{ $coverTitleLine2 }}</div>
                    <div class="cover-subtitle">{{ strtoupper($group['project_name']) }}</div>
                </div>

                <div class="cover-footer">
                    <div class="cover-week">{{ strtoupper($group['week_label']) }}</div>
                    <div class="cover-dates">{{ strtoupper($group['cover_date_range']) }}</div>
                </div>
            </div>

            {{-- MIDDLE PAGES: INDIVIDUAL DAILY REPORT (LHP) PAGES --}}
            @foreach ($group['entries'] as $eIdx => $entry)
                @php
                    $presentTotal = ($entry['attendance']['present_count'] ?? 0) + ($entry['attendance']['half_day_count'] ?? 0);
                    $sickTotal = $entry['attendance']['sick_count'] ?? 0;
                    $permitTotal = $entry['attendance']['permit_count'] ?? 0;
                    $absentTotal = $entry['attendance']['absent_count'] ?? 0;
                    $workItems = is_array($entry['work_items']) ? array_values($entry['work_items']) : [];
                    $purchaseInvoices = $entry['purchase_invoices'] ?? [];
                    $reporterName = $entry['reporter_name'] ?? 'Admin Konstruksi';
                    $initials = collect(explode(' ', trim($reporterName)))
                        ->filter()
                        ->take(2)
                        ->map(fn ($w) => mb_strtoupper(mb_substr($w, 0, 1)))
                        ->implode('');
                    $photosByItem = [];
                    $generalPhotos = [];
                    foreach ($entry['embedded_photos'] ?? [] as $ph) {
                        if ($ph['work_item_index'] !== null && isset($workItems[(int) $ph['work_item_index']])) {
                            $photosByItem[(int) $ph['work_item_index']][] = $ph;
                        } else {
                            $generalPhotos[] = $ph;
                        }
                    }
                @endphp

                <div class="lhp-page">
                    <table class="lhp-header">
                        <tr>
                            <td style="width: 46px;">
                                @if (! empty($logoDataUri))
                                    <img src="{{ $logoDataUri }}" alt="RIM Projects" style="height: 26px; width: auto;">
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

                    <div class="header-divider"></div>

                    <div class="doc-title">Daily Report (LHP)</div>
                    <div class="doc-sub">{{ $group['project_code'] }} — {{ $group['project_name'] }}</div>

                    <table class="kpi-grid">
                        <tr>
                            <td class="kpi-card">
                                <div class="kpi-label">TANGGAL</div>
                                <div class="kpi-value">{{ $entry['date_long'] }}</div>
                            </td>
                            <td class="kpi-card">
                                <div class="kpi-label">CUACA</div>
                                <div class="kpi-value">{{ $entry['weather_label'] }}</div>
                            </td>
                            <td class="kpi-card">
                                <div class="kpi-label">KEHADIRAN</div>
                                <table class="att-mini" style="margin-top: 3px; width: auto;">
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
                                $beforePhotos = array_values(array_filter($itemPhotos, fn ($p) => ($p['type'] ?? '') === 'before'));
                                $afterPhotos = array_values(array_filter($itemPhotos, fn ($p) => ($p['type'] ?? '') !== 'before'));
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
                                @if ($includePhotos)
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
                                @endif
                            </div>
                        @endforeach
                    @else
                        <div class="item-card">
                            <div class="item-header">
                                <span class="item-num">1</span>
                                <span class="item-title">{!! nl2br(e($entry['work_summary'])) !!}</span>
                            </div>
                        </div>
                    @endif

                    @if ($includePhotos && count($generalPhotos) > 0)
                        <div class="item-card">
                            <div class="item-header">
                                <span class="item-title">Dokumentasi Foto Hari Ini</span>
                            </div>
                            <div style="padding: 8px 10px;">
                                @foreach ($generalPhotos as $gp)
                                    @if (! empty($gp['data_uri']))
                                        <img src="{{ $gp['data_uri'] }}" alt="{{ $gp['caption'] ?? 'Foto Lapangan' }}" class="photo-thumb-general">
                                    @endif
                                @endforeach
                            </div>
                        </div>
                    @endif

                    @if (! $isClientVersion)
                        <table class="section-bar" style="margin-top: 10px;">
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
                                    <th style="width: 110px;">NO. NOTA</th>
                                    <th style="width: 72px;">STATUS</th>
                                    <th style="width: 100px; text-align: right;">TOTAL</th>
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
                                        <td colspan="4" style="text-align: center; color: #94a3b8; padding: 8px;">Tidak ada pembelian material tercatat pada tanggal ini.</td>
                                    </tr>
                                @endforelse
                            </tbody>
                        </table>
                    @endif

                    <div class="text-section">
                        <div class="text-section-head">KENDALA</div>
                        <div class="quote-line">{!! ! empty($entry['issues']) ? nl2br(e($entry['issues'])) : '—' !!}</div>
                    </div>

                    <div class="text-section">
                        <div class="text-section-head">CATATAN</div>
                        <div class="quote-line">{!! ! empty($entry['tomorrow_plan']) ? nl2br(e($entry['tomorrow_plan'])) : '—' !!}</div>
                    </div>

                    <table class="reporter-row">
                        <tr>
                            <td>
                                <span class="avatar-circle">{{ $initials ?: 'RK' }}</span>
                                <span style="font-size: 8.5px; color: #64748b;">Penginput:</span>
                                <strong style="font-size: 8.5px; color: #0f172a;">{{ $reporterName }}</strong>
                            </td>
                            <td style="text-align: right; font-size: 7.5px; color: #94a3b8;">
                                {{ $entry['ref_no'] }}
                            </td>
                        </tr>
                    </table>

                    <div class="lhp-footer">
                        <table>
                            <tr>
                                <td>Daily Report (LHP) &middot; {{ $group['project_code'] }} — {{ $group['project_name'] }}</td>
                                <td style="text-align: right;">Hari {{ $eIdx + 1 }} dari {{ count($group['entries']) }}</td>
                            </tr>
                        </table>
                    </div>
                </div>
            @endforeach

            {{-- FINAL PAGE: DAILY REPORT SUMMARY + ATTACHMENT CHECKLIST + 3 SIGNATURES --}}
            <div class="summary-page">
                <div class="summary-left-bar"></div>

                <div class="summary-inner">
                    <div class="summary-brand">
                        <table>
                            <tr>
                                <td>
                                    @if (! empty($logoDataUri))
                                        <img src="{{ $logoDataUri }}" alt="RIM Projects" class="cover-logo">
                                    @else
                                        <strong style="font-size: 22px; color: #0f2744;">RIM PROJECTS</strong>
                                    @endif
                                </td>
                                <td class="cover-tagline">
                                    Consultant &amp; Contractor<br>Company
                                </td>
                            </tr>
                        </table>
                    </div>

                    <div class="summary-title-block">
                        <div class="summary-title">daily report<br>summary</div>
                        <div class="summary-subtitle">{{ strtoupper($group['project_name']) }}</div>
                    </div>

                    <div class="checklist-heading">DAILY REPORT ATTACHMENT CHECKLIST</div>

                    @if (! $isClientVersion && $group['total_purchases_count'] > 0)
                        <div class="spend-strip">
                            <strong>Total Pembelian Material Periode Ini:</strong>
                            {{ $group['total_purchases_count'] }} nota tercatat &middot;
                            <strong>Rp {{ number_format($group['total_purchases_spend'], 0, ',', '.') }}</strong>
                        </div>
                    @endif

                    <table class="checklist-table {{ $isCompactChecklist ? 'compact' : '' }}">
                        <thead>
                            <tr>
                                <th style="width: 19%;">DAY</th>
                                <th style="width: 21%;">DATE</th>
                                <th style="width: 18%;">WEATHER</th>
                                <th style="width: 20%;">STATUS</th>
                                <th class="col-notes" style="width: 22%;">NOTES</th>
                            </tr>
                        </thead>
                        <tbody>
                            @foreach ($group['entries'] as $entry)
                                <tr>
                                    <td><strong>{{ $entry['day_name_en'] ?? $entry['day_name'] }}</strong></td>
                                    <td><span class="date-pill">{{ $entry['date_pill_en'] ?? $entry['date_short'] }}</span></td>
                                    <td>{{ $entry['weather_label_en'] ?? $entry['weather_label'] }}</td>
                                    <td>
                                        <span class="status-check">
                                            <span class="check-ring">&#10003;</span>Attached
                                        </span>
                                    </td>
                                    <td class="col-notes">{{ $entry['checklist_note'] ?? 'Exported from RIM Konstruksi' }}</td>
                                </tr>
                            @endforeach
                        </tbody>
                    </table>
                </div>

                {{-- 3-Column Approval Signature Block --}}
                <div class="summary-sig-wrap">
                    <table class="summary-sig-table">
                        <tr>
                            <td>
                                <div class="sig-role-top">PREPARED BY,</div>
                                <div class="sig-role-title">ADMIN PROJECT</div>
                                <div class="sig-stage">
                                    @if (! empty($adminProjectSigDataUri))
                                        <img src="{{ $adminProjectSigDataUri }}" alt="TTD {{ $preparedName }}" style="height: 68px; width: auto; max-width: 120px; margin-top: 4px;">
                                    @endif
                                </div>
                                <div class="sig-name">{{ strtoupper($preparedName) }}</div>
                            </td>
                            <td>
                                <div class="sig-role-top">APPROVED BY,</div>
                                <div class="sig-role-title">FOUNDER &amp; DIRECTOR,</div>
                                <div class="sig-stage">
                                    @if (! empty($stampDataUri))
                                        <img src="{{ $stampDataUri }}" alt="Cap RIM Projects" style="position: absolute; left: 19px; top: 10px; width: 112px; height: 58px; opacity: 0.72;">
                                    @endif
                                    @if (! empty($signatureDataUri))
                                        <img src="{{ $signatureDataUri }}" alt="TTD {{ $approvedName }}" style="position: absolute; left: 47px; top: 1px; width: 56px; height: 74px;">
                                    @endif
                                </div>
                                <div class="sig-name">{{ strtoupper($approvedName) }}</div>
                            </td>
                            <td>
                                <div class="sig-role-top">CHECKED BY,</div>
                                <div class="sig-role-title">SITE SUPERVISOR,</div>
                                <div class="sig-stage">
                                    @if (! empty($siteSupervisorSigDataUri))
                                        <img src="{{ $siteSupervisorSigDataUri }}" alt="TTD {{ $checkedName }}" style="height: 64px; width: auto; max-width: 125px; margin-top: 6px;">
                                    @endif
                                </div>
                                <div class="sig-name">{{ strtoupper($checkedName) }}</div>
                            </td>
                        </tr>
                    </table>
                </div>
            </div>
        @endforeach
    @endif
</body>
</html>
