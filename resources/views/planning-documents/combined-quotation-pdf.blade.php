<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rekap Penawaran Gabungan — {{ $refNo }}</title>
    <style>
        @page { margin: 14mm 15mm; }
        body { font-family: Helvetica, Arial, sans-serif; color: #1f2937; font-size: 10px; line-height: 1.42; }
        table { width: 100%; border-collapse: collapse; }
        .header-table td { vertical-align: top; }
        .doc-title { font-size: 16px; font-weight: bold; letter-spacing: 0.8px; color: #111827; text-align: right; }
        .doc-subtitle { font-size: 9.5px; font-weight: bold; letter-spacing: 0.6px; color: #2d5a5c; text-align: right; margin-top: 2px; }
        .address-box { font-size: 8.8px; color: #4b5563; text-align: right; margin-top: 4px; line-height: 1.38; }
        .divider { border-top: 2px solid #2d5a5c; margin: 10px 0; }
        .meta-table td { padding: 2px 4px; vertical-align: top; font-size: 9.6px; }
        .meta-label { width: 112px; font-weight: bold; color: #374151; }
        .intro { margin: 10px 0 12px; text-align: justify; font-size: 9.8px; }
        .section-bar {
            margin-top: 12px;
            background: #eef4f4;
            border-left: 3px solid #2d5a5c;
            padding: 5px 9px;
            font-size: 9.6px;
            font-weight: bold;
            color: #1f4547;
        }
        .section-meta { font-weight: normal; color: #4b5563; font-size: 8.8px; margin-left: 6px; }
        .items-table { margin-top: 5px; }
        .items-table th { background: #2d5a5c; color: #ffffff; padding: 6px 8px; font-size: 9px; text-transform: uppercase; letter-spacing: 0.4px; text-align: left; }
        .items-table th.right, .items-table td.right { text-align: right; }
        .items-table th.center, .items-table td.center { text-align: center; }
        .items-table td { padding: 6.5px 8px; border-bottom: 1px solid #e5e7eb; vertical-align: top; font-size: 9.5px; }
        .subtotal-strip td { padding: 4.5px 8px; font-size: 9.4px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; }
        .subtotal-strip-strong td { padding: 5.5px 8px; font-size: 9.6px; font-weight: bold; background: #f3f7f7; border-bottom: 1px solid #cbd5e1; }
        .summary-box { margin-top: 14px; border: 1px solid #cbd5e1; border-radius: 4px; overflow: hidden; page-break-inside: avoid; }
        .summary-header { background: #1f4547; color: #ffffff; font-size: 9.6px; font-weight: bold; letter-spacing: 0.5px; padding: 6.5px 10px; text-transform: uppercase; }
        .summary-table td { padding: 5px 10px; font-size: 9.6px; border-bottom: 1px solid #f1f5f9; }
        .summary-row-strong td { font-weight: bold; background: #f3f7f7; border-top: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; font-size: 10.2px; color: #111827; }
        .terbilang-row td { font-style: italic; font-size: 8.8px; color: #4b5563; background: #fafafa; padding: 4px 10px; }
        .paid-section-row td { font-weight: bold; font-size: 9px; color: #065f46; background: #ecfdf5; padding: 5px 10px; text-transform: uppercase; letter-spacing: 0.3px; }
        .paid-item-row td { font-size: 9.1px; color: #065f46; padding: 4px 10px; }
        .balance-row td { font-weight: bold; font-size: 11px; background: #2d5a5c; color: #ffffff; padding: 7.5px 10px; border-bottom: none; }
        .balance-terbilang td { font-style: italic; font-size: 8.9px; color: #1f4547; background: #eef4f4; padding: 5px 10px; border-bottom: none; }
        .closing { margin-top: 12px; text-align: justify; font-size: 9.6px; }
        .footer-grid { margin-top: 18px; page-break-inside: avoid; }
        .bank-box { background: #f9fafb; border: 1px solid #e5e7eb; padding: 9px 11px; border-radius: 4px; font-size: 9px; }
        .bank-box h4 { margin: 0 0 4px; font-size: 9.2px; color: #2d5a5c; letter-spacing: 0.4px; }
        .sig-box { text-align: center; font-size: 9.6px; }
        .sig-space { height: 52px; }
    </style>
</head>
<body>
    <table class="header-table">
        <tr>
            <td style="width: 40%;">
                @if ($logoDataUri)
                    <img src="{{ $logoDataUri }}" alt="RIM Projects" style="height: 44px; width: auto;">
                @else
                    <div style="font-size: 18px; font-weight: bold; color: #2d5a5c;">RIM PROJECTS</div>
                @endif
            </td>
            <td style="width: 60%;">
                <div class="doc-title">REKAP PENAWARAN GABUNGAN</div>
                <div class="doc-subtitle">KONTRAK INDUK &amp; PEKERJAAN TAMBAHAN (ADENDUM)</div>
                <div class="address-box">
                    <strong>ADDRESS</strong><br>
                    Jl. Edelweiss Blok D2. 4 Komplek Permata Biru<br>
                    Desa Cinunuk, Kec. Cileunyi, Kota Bandung, Jawa Barat 40624<br>
                    0821-1857-0531 &nbsp;|&nbsp; @rimprojects89_ &nbsp;|&nbsp; rimprojects89@gmail.com
                </div>
            </td>
        </tr>
    </table>

    <div class="divider"></div>

    <table class="meta-table">
        <tr>
            <td class="meta-label">BILL TO</td>
            <td style="width: 10px;">:</td>
            <td><strong>{{ $rootQuote->client_name }}</strong></td>
            <td class="meta-label" style="text-align: right;">TANGGAL REKAP</td>
            <td style="width: 10px;">:</td>
            <td style="width: 128px;">{{ now()->format('d-M-Y') }}</td>
        </tr>
        <tr>
            <td class="meta-label">PROJECT NAME</td>
            <td>:</td>
            <td>{{ $rootQuote->project_title }}</td>
            <td class="meta-label" style="text-align: right;">NO. REKAP</td>
            <td>:</td>
            <td><strong>{{ $refNo }}</strong></td>
        </tr>
        <tr>
            <td class="meta-label">REF. KONTRAK INDUK</td>
            <td>:</td>
            <td><strong>{{ $rootQuote->documentNumber('SP') }}</strong> ({{ $rootQuote->quote_date->format('d-M-Y') }})</td>
            <td class="meta-label" style="text-align: right;">JUMLAH ADENDUM</td>
            <td>:</td>
            <td>{{ $addendums->count() }} Dokumen</td>
        </tr>
        @if ($rootQuote->client_phone)
            <tr>
                <td class="meta-label">NO. WHATSAPP</td>
                <td>:</td>
                <td colspan="4">{{ $rootQuote->client_phone }}</td>
            </tr>
        @endif
    </table>

    <div class="intro">
        Dengan Hormat,<br><br>
        Berikut kami sampaikan <strong>Rekapitulasi Gabungan Surat Penawaran</strong> untuk proyek <strong>{{ $rootQuote->project_title }}</strong>, yang menggabungkan rincian <strong>Kontrak Awal (Induk)</strong> beserta seluruh <strong>Pekerjaan Tambahan (Adendum)</strong> yang telah diterbitkan, lengkap dengan rekap pembayaran yang telah diterima dan sisa tagihan akhir:
    </div>

    {{-- BAGIAN A: KONTRAK AWAL (INDUK) --}}
    <div class="section-bar">
        BAGIAN A — KONTRAK AWAL (INDUK: {{ $rootQuote->documentNumber('SP') }})
        <span class="section-meta">| Tanggal {{ $rootQuote->quote_date->format('d-M-Y') }} — {{ $rootQuote->project_title }}</span>
    </div>

    <table class="items-table">
        <thead>
            <tr>
                <th style="width: 52%;">Description</th>
                <th class="center" style="width: 13%;">Total Area</th>
                <th class="right" style="width: 17%;">Price</th>
                <th class="right" style="width: 18%;">Total</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($rootQuote->items as $item)
                <tr>
                    <td>{!! nl2br(e($item->description)) !!}</td>
                    <td class="center">
                        @if ($item->unit_type === 'ls')
                            Ls
                        @else
                            {{ rtrim(rtrim(number_format($item->quantity, 2, '.', ''), '0'), '.') }} m²
                        @endif
                    </td>
                    <td class="right">Rp {{ number_format($item->unit_price, 0, ',', '.') }}</td>
                    <td class="right"><strong>Rp {{ number_format($item->total_price, 0, ',', '.') }}</strong></td>
                </tr>
            @endforeach
            @if ($rootQuote->survey_mode === 'included' && $rootQuote->survey_fee > 0)
                <tr>
                    <td>
                        <strong>Biaya Survey Lokasi Proyek</strong><br>
                        Kunjungan pengukuran lahan &amp; data eksisting
                    </td>
                    <td class="center">Ls</td>
                    <td class="right">Rp {{ number_format($rootQuote->survey_fee, 0, ',', '.') }}</td>
                    <td class="right"><strong>Rp {{ number_format($rootQuote->survey_fee, 0, ',', '.') }}</strong></td>
                </tr>
            @endif
        </tbody>
    </table>
    <table>
        @if ($rootQuote->discount_amount > 0)
            <tr class="subtotal-strip">
                <td style="width: 72%; text-align: right; color: #b91c1c;">
                    Diskon Kontrak Awal {{ $rootQuote->discount_type === 'percent' ? "({$rootQuote->discount_value}%)" : '' }}
                </td>
                <td style="width: 28%; text-align: right; color: #b91c1c;">
                    - Rp {{ number_format($rootQuote->discount_amount, 0, ',', '.') }}
                </td>
            </tr>
        @endif
        @if ($rootQuote->agreed_contract_value && $rootQuote->agreed_contract_value > 0)
            <tr class="subtotal-strip">
                <td style="width: 72%; text-align: right; color: #065f46;">
                    Harga Deal / Nilai Kontrak Jadi (Desain Induk)
                </td>
                <td style="width: 28%; text-align: right; color: #065f46;">
                    Rp {{ number_format($rootQuote->agreed_contract_value, 0, ',', '.') }}
                </td>
            </tr>
        @endif
        <tr class="subtotal-strip-strong">
            <td style="width: 72%; text-align: right;">SUBTOTAL KONTRAK AWAL (BAGIAN A)</td>
            <td style="width: 28%; text-align: right;">Rp {{ number_format($rootQuote->totalBillable(), 0, ',', '.') }}</td>
        </tr>
    </table>

    {{-- BAGIAN B: ADENDUM / PEKERJAAN TAMBAHAN --}}
    @foreach ($addendums as $idx => $add)
        <div class="section-bar">
            BAGIAN B{{ $addendums->count() > 1 ? '.'.($idx + 1) : '' }} — PEKERJAAN TAMBAHAN / ADENDUM {{ $idx + 1 }} ({{ $add->documentNumber('SP') }})
            <span class="section-meta">| Tanggal {{ $add->quote_date->format('d-M-Y') }} — {{ $add->project_title }}</span>
        </div>

        <table class="items-table">
            <thead>
                <tr>
                    <th style="width: 52%;">Description</th>
                    <th class="center" style="width: 13%;">Total Area</th>
                    <th class="right" style="width: 17%;">Price</th>
                    <th class="right" style="width: 18%;">Total</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($add->items as $item)
                    <tr>
                        <td>{!! nl2br(e($item->description)) !!}</td>
                        <td class="center">
                            @if ($item->unit_type === 'ls')
                                Ls
                            @else
                                {{ rtrim(rtrim(number_format($item->quantity, 2, '.', ''), '0'), '.') }} m²
                            @endif
                        </td>
                        <td class="right">Rp {{ number_format($item->unit_price, 0, ',', '.') }}</td>
                        <td class="right"><strong>Rp {{ number_format($item->total_price, 0, ',', '.') }}</strong></td>
                    </tr>
                @endforeach
                @if ($add->survey_mode === 'included' && $add->survey_fee > 0)
                    <tr>
                        <td><strong>Biaya Survey Tambahan</strong></td>
                        <td class="center">Ls</td>
                        <td class="right">Rp {{ number_format($add->survey_fee, 0, ',', '.') }}</td>
                        <td class="right"><strong>Rp {{ number_format($add->survey_fee, 0, ',', '.') }}</strong></td>
                    </tr>
                @endif
            </tbody>
        </table>
        <table>
            @if ($add->discount_amount > 0)
                <tr class="subtotal-strip">
                    <td style="width: 72%; text-align: right; color: #b91c1c;">
                        Diskon Adendum {{ $idx + 1 }} {{ $add->discount_type === 'percent' ? "({$add->discount_value}%)" : '' }}
                    </td>
                    <td style="width: 28%; text-align: right; color: #b91c1c;">
                        - Rp {{ number_format($add->discount_amount, 0, ',', '.') }}
                    </td>
                </tr>
            @endif
            @if ($add->agreed_contract_value && $add->agreed_contract_value > 0)
                <tr class="subtotal-strip">
                    <td style="width: 72%; text-align: right; color: #065f46;">
                        Harga Deal Adendum {{ $idx + 1 }}
                    </td>
                    <td style="width: 28%; text-align: right; color: #065f46;">
                        Rp {{ number_format($add->agreed_contract_value, 0, ',', '.') }}
                    </td>
                </tr>
            @endif
            <tr class="subtotal-strip-strong">
                <td style="width: 72%; text-align: right;">SUBTOTAL ADENDUM {{ $idx + 1 }}</td>
                <td style="width: 28%; text-align: right;">Rp {{ number_format($add->totalBillable(), 0, ',', '.') }}</td>
            </tr>
        </table>
    @endforeach

    {{-- RINGKASAN KEUANGAN GABUNGAN --}}
    <div class="summary-box">
        <div class="summary-header">Ringkasan Keuangan Gabungan (Kontrak Induk + Adendum)</div>
        <table class="summary-table">
            <tr>
                <td style="width: 70%;">Total Kontrak Awal (Bagian A — {{ $rootQuote->documentNumber('SP') }})</td>
                <td style="width: 30%; text-align: right;">Rp {{ number_format($combinedSummary['parent_total'], 0, ',', '.') }}</td>
            </tr>
            <tr>
                <td>Total Pekerjaan Tambahan / Adendum ({{ $combinedSummary['addendums_count'] }} Dokumen)</td>
                <td style="text-align: right;">+ Rp {{ number_format($combinedSummary['addendums_total'], 0, ',', '.') }}</td>
            </tr>
            <tr class="summary-row-strong">
                <td>GRAND TOTAL NILAI KONTRAK GABUNGAN</td>
                <td style="text-align: right;">Rp {{ number_format($combinedSummary['combined_total'], 0, ',', '.') }}</td>
            </tr>
            <tr class="terbilang-row">
                <td colspan="2">Terbilang: {{ $terbilangTotal }}</td>
            </tr>

            @if (! empty($paidEntries))
                <tr class="paid-section-row">
                    <td colspan="2">Rincian Pembayaran Sudah Diterima</td>
                </tr>
                @foreach ($paidEntries as $entry)
                    <tr class="paid-item-row">
                        <td>
                            {{ $entry['source'] }} — {{ $entry['label'] }}
                            @if (! empty($entry['paid_at']))
                                <span style="color: #6b7280;">(Lunas: {{ $entry['paid_at'] }})</span>
                            @endif
                        </td>
                        <td style="text-align: right;">- Rp {{ number_format($entry['amount'], 0, ',', '.') }}</td>
                    </tr>
                @endforeach
                <tr class="paid-item-row" style="font-weight: bold; border-top: 1px solid #d1fae5;">
                    <td>TOTAL SUDAH DIBAYARKAN</td>
                    <td style="text-align: right;">- Rp {{ number_format($combinedSummary['combined_paid'], 0, ',', '.') }}</td>
                </tr>
            @endif

            <tr class="balance-row">
                <td>SISA TAGIHAN GABUNGAN (BALANCE DUE)</td>
                <td style="text-align: right;">Rp {{ number_format($combinedSummary['combined_remaining'], 0, ',', '.') }}</td>
            </tr>
            <tr class="balance-terbilang">
                <td colspan="2">Terbilang Sisa Tagihan: <strong>{{ $terbilangRemaining }}</strong></td>
            </tr>
        </table>
    </div>

    <div class="closing">
        Dokumen ini merupakan rekapitulasi resmi nilai kontrak gabungan antara surat penawaran induk dan adendum pekerjaan tambahan. Apabila terdapat hal yang perlu dikonfirmasi, silakan menghubungi tim kami. Atas kepercayaan dan kerja samanya, kami ucapkan terima kasih.
    </div>

    <table class="footer-grid">
        <tr>
            <td style="width: 62%; vertical-align: bottom; padding-right: 14px;">
                <div class="bank-box">
                    <h4>PAYMENT VIA TRANSFER TO</h4>
                    <strong>BANK BNI</strong> : 1852963974 (a.n CV RIM PROJECTS)<br>
                    <strong>BANK BRI</strong> : 0749 0105 1617 533 (a.n Rahman Hakim)<br>
                    <strong>BANK MANDIRI</strong> : 1310016471387 (a.n Rahman Hakim)<br>
                    <strong>BANK BCA</strong> : 7751201790 (a.n Annisa Intan Kencana)
                </div>
            </td>
            <td style="width: 38%; vertical-align: bottom;">
                <div class="sig-box">
                    <strong>FOUNDER</strong><br>
                    <div class="sig-space" style="display: inline-block; position: relative; height: 82px; width: 160px; margin: 6px 0 4px;">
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
                </div>
            </td>
        </tr>
    </table>
</body>
</html>
