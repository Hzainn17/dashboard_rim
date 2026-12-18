<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Kwitansi Gabungan — {{ $refNo }}</title>
    <style>
        @page { margin: 14mm 15mm; }
        body { font-family: Helvetica, Arial, sans-serif; color: #1f2937; font-size: 10px; line-height: 1.42; }
        table { width: 100%; border-collapse: collapse; }
        .header-table td { vertical-align: top; }
        .doc-title { font-size: 18px; font-weight: bold; letter-spacing: 1px; color: #111827; text-align: right; }
        .doc-subtitle { font-size: 9.2px; font-weight: bold; letter-spacing: 0.6px; color: #2d5a5c; text-align: right; margin-top: 2px; }
        .address-box { font-size: 8.8px; color: #4b5563; text-align: right; margin-top: 4px; line-height: 1.38; }
        .divider { border-top: 2px solid #2d5a5c; margin: 10px 0; }
        .meta-table td { padding: 2.5px 4px; vertical-align: top; font-size: 9.6px; }
        .meta-label { width: 112px; font-weight: bold; color: #374151; }
        .amount-box { margin-top: 12px; border: 2px solid #2d5a5c; border-radius: 6px; padding: 12px 15px; background: #f3f8f8; page-break-inside: avoid; }
        .amount-header-table td { vertical-align: middle; }
        .amount-label { font-size: 9px; font-weight: bold; letter-spacing: 0.6px; color: #2d5a5c; text-transform: uppercase; }
        .amount-value { font-size: 21px; font-weight: bold; color: #111827; margin-top: 3px; }
        .paid-stamp { display: inline-block; padding: 4px 10px; background: #d1fae5; color: #065f46; border: 1px solid #10b981; border-radius: 4px; font-size: 9.2px; font-weight: bold; letter-spacing: 0.5px; }
        .terbilang-box { margin-top: 9px; padding: 7px 11px; background: #ffffff; border: 1px dashed #94a3b8; font-style: italic; font-weight: bold; color: #1f2937; font-size: 10px; }
        .section-bar {
            margin-top: 13px;
            background: #eef4f4;
            border-left: 3px solid #2d5a5c;
            padding: 5px 9px;
            font-size: 9.2px;
            font-weight: bold;
            color: #1f4547;
            text-transform: uppercase;
            letter-spacing: 0.3px;
        }
        .items-table { margin-top: 4px; }
        .items-table th { background: #2d5a5c; color: #ffffff; padding: 5.5px 8px; font-size: 8.7px; text-transform: uppercase; letter-spacing: 0.4px; text-align: left; }
        .items-table th.right, .items-table td.right { text-align: right; }
        .items-table th.center, .items-table td.center { text-align: center; }
        .items-table td { padding: 6px 8px; border-bottom: 1px solid #e5e7eb; vertical-align: top; font-size: 9.3px; }
        .total-strip td { padding: 6.5px 8px; font-size: 9.8px; font-weight: bold; background: #eef4f4; border-top: 1.5px solid #2d5a5c; border-bottom: 1.5px solid #2d5a5c; color: #111827; }
        .summary-box { margin-top: 12px; border: 1px solid #cbd5e1; border-radius: 4px; overflow: hidden; page-break-inside: avoid; }
        .summary-header { background: #1f4547; color: #ffffff; font-size: 9px; font-weight: bold; letter-spacing: 0.4px; padding: 5.5px 10px; text-transform: uppercase; }
        .summary-table td { padding: 4.5px 10px; font-size: 9.3px; border-bottom: 1px solid #f1f5f9; }
        .summary-row-paid td { color: #065f46; background: #f6fef9; font-weight: bold; }
        .summary-row-rem td { font-weight: bold; background: #f8fafc; border-bottom: none; color: #111827; }
        .lunas-pill { display: inline-block; padding: 1.5px 7px; background: #d1fae5; color: #065f46; border: 1px solid #10b981; border-radius: 3px; font-size: 8.3px; font-weight: bold; margin-left: 4px; }
        .footer-grid { margin-top: 22px; page-break-inside: avoid; }
        .contact-box { background: #f9fafb; border: 1px solid #e5e7eb; padding: 10px 12px; border-radius: 4px; font-size: 9.2px; color: #374151; }
        .sig-box { text-align: center; font-size: 9.6px; }
        .sig-space { height: 54px; }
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
                <div class="doc-title">KWITANSI GABUNGAN</div>
                <div class="doc-subtitle">KONTRAK UTAMA &amp; ADENDUM PEKERJAAN TAMBAHAN</div>
                <div class="address-box">
                    <strong>ADDRESS</strong><br>
                    Jl. Edelweiss Blok D2. 4 Komplek Permata Biru<br>
                    Desa Cinunuk, Kec. Cileunyi, Kota Bandung, Jawa Barat 40624
                </div>
            </td>
        </tr>
    </table>

    <div class="divider"></div>

    <table class="meta-table">
        <tr>
            <td class="meta-label">NO. KWITANSI</td>
            <td style="width: 10px;">:</td>
            <td><strong>{{ $refNo }}</strong></td>
            <td class="meta-label" style="text-align: right; width: 122px;">TAHAP PEMBAYARAN</td>
            <td style="width: 10px;">:</td>
            <td style="width: 155px;"><strong>{{ $stageSummaryLabel }}</strong></td>
        </tr>
        <tr>
            <td class="meta-label">RECEIVED FROM</td>
            <td>:</td>
            <td><strong>{{ $rootQuote->client_name }}</strong></td>
            <td class="meta-label" style="text-align: right;">DATE</td>
            <td>:</td>
            <td>{{ $paidDate->format('d-M-Y') }}</td>
        </tr>
        <tr>
            <td class="meta-label">NO. WHATSAPP</td>
            <td>:</td>
            <td>{{ $rootQuote->client_phone ?: '-' }}</td>
            <td class="meta-label" style="text-align: right;">STATUS</td>
            <td>:</td>
            <td><strong style="color: #065f46;">PAID / LUNAS</strong></td>
        </tr>
        <tr>
            <td class="meta-label">PROJECT NAME</td>
            <td>:</td>
            <td colspan="4">{{ $rootQuote->project_title }}</td>
        </tr>
        <tr>
            <td class="meta-label">REF. KONTRAK</td>
            <td>:</td>
            <td colspan="4">
                <strong>{{ $rootQuote->documentNumber('SP') }}</strong>
                @foreach ($addendums as $idx => $add)
                    + <strong>{{ $add->documentNumber('SP') }}</strong> (Adendum {{ $idx + 1 }})
                @endforeach
            </td>
        </tr>
    </table>

    <div class="amount-box">
        <table class="amount-header-table">
            <tr>
                <td>
                    <div class="amount-label">JUMLAH PEMBAYARAN DITERIMA (GABUNGAN)</div>
                    <div class="amount-value">Rp {{ number_format($receivedTotal, 0, ',', '.') }}</div>
                </td>
                <td style="text-align: right; vertical-align: top;">
                    <span class="paid-stamp">PAID · {{ $paidDate->format('d-M-Y') }}</span>
                </td>
            </tr>
        </table>
        <div class="terbilang-box">
            --- {{ $terbilangReceived }} ---
        </div>
    </div>

    <div class="section-bar">
        Rincian Pembayaran yang Diterima ({{ count($selectedLines) }} Tahap)
    </div>
    <table class="items-table">
        <thead>
            <tr>
                <th style="width: 44%;">Dokumen &amp; Referensi</th>
                <th style="width: 24%;">Tahap Pembayaran</th>
                <th class="center" style="width: 14%;">Tgl. Bayar</th>
                <th class="right" style="width: 18%;">Nominal</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($selectedLines as $line)
                <tr>
                    <td>
                        <strong>{{ $line['doc_label'] }}</strong> ({{ $line['doc_ref'] }})<br>
                        <span style="color: #4b5563; font-size: 8.6px;">{{ $line['project_title'] }}</span>
                    </td>
                    <td>
                        <strong>{{ $line['stage_label'] }}</strong>
                        @if ($line['stage_key'] === 'survey')
                            <br><span style="color: #6b7280; font-size: 8.4px;">Biaya Survey Lokasi</span>
                        @endif
                    </td>
                    <td class="center">{{ $line['paid_at_formatted'] ?: $paidDate->format('d-M-Y') }}</td>
                    <td class="right"><strong>Rp {{ number_format($line['amount'], 0, ',', '.') }}</strong></td>
                </tr>
            @endforeach
            <tr class="total-strip">
                <td colspan="3">TOTAL PEMBAYARAN DITERIMA PADA KWITANSI INI</td>
                <td class="right">Rp {{ number_format($receivedTotal, 0, ',', '.') }}</td>
            </tr>
        </tbody>
    </table>

    @if (! empty($combinedSummary))
        <div class="summary-box">
            <div class="summary-header">Posisi Kontrak Gabungan (Kontrak Utama + {{ $addendums->count() }} Adendum)</div>
            <table class="summary-table">
                <tr>
                    <td style="width: 70%;">Total Nilai Kontrak Gabungan</td>
                    <td style="width: 30%; text-align: right;"><strong>Rp {{ number_format($combinedSummary['combined_total'], 0, ',', '.') }}</strong></td>
                </tr>
                <tr class="summary-row-paid">
                    <td>Total Akumulasi Pembayaran Masuk (Sudah Diterima)</td>
                    <td style="text-align: right;">Rp {{ number_format($combinedSummary['combined_paid'], 0, ',', '.') }}</td>
                </tr>
                <tr class="summary-row-rem">
                    <td>Sisa Kewajiban Kontrak Gabungan</td>
                    <td style="text-align: right;">
                        Rp {{ number_format($combinedSummary['combined_remaining'], 0, ',', '.') }}
                        @if ((int) $combinedSummary['combined_remaining'] === 0)
                            <span class="lunas-pill">LUNAS PENUH</span>
                        @endif
                    </td>
                </tr>
            </table>
        </div>
    @endif

    <table class="footer-grid">
        <tr>
            <td style="width: 55%; vertical-align: bottom; padding-right: 14px;">
                <div class="contact-box">
                    <strong style="color: #2d5a5c;">CONTACT STUDIO</strong><br>
                    WhatsApp : 0821-1857-0531<br>
                    Instagram : @rimprojects89_<br>
                    Email : rimprojects89@gmail.com
                </div>
            </td>
            <td style="width: 45%; vertical-align: bottom;">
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
