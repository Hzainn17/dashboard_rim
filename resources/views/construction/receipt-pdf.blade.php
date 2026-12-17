<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Kwitansi Konstruksi — {{ $payment->ref_no }}</title>
    <style>
        @page { margin: 16mm 16mm; }
        body { font-family: Helvetica, Arial, sans-serif; color: #1f2937; font-size: 10.5px; line-height: 1.48; }
        table { width: 100%; border-collapse: collapse; }
        .doc-title { font-size: 20px; font-weight: bold; letter-spacing: 1.2px; color: #0f1d36; text-align: right; }
        .doc-sub { font-size: 9px; font-weight: bold; letter-spacing: 0.6px; color: #c97a1a; text-align: right; margin-top: 2px; }
        .address-box { font-size: 8.8px; color: #4b5563; text-align: right; margin-top: 4px; line-height: 1.4; }
        .divider { border-top: 2px solid #0f1d36; margin: 12px 0; }
        .receipt-card { border: 1.5px solid #cbd5e1; border-radius: 6px; padding: 14px 16px; background: #ffffff; }
        .meta-table td { padding: 5px 4px; vertical-align: top; font-size: 10.2px; border-bottom: 1px dashed #e5e7eb; }
        .meta-label { width: 155px; font-weight: bold; color: #374151; }
        .amount-box { margin-top: 14px; background: #0f1d36; color: #ffffff; padding: 11px 14px; border-radius: 5px; }
        .terbilang-box { margin-top: 8px; background: #f8fafc; border: 1px solid #e2e8f0; border-left: 3px solid #c97a1a; padding: 8px 12px; font-style: italic; font-size: 10px; color: #1f2937; }
        .paid-badge { display: inline-block; background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; font-size: 9px; font-weight: bold; padding: 2px 8px; border-radius: 10px; }
        .footer-grid { margin-top: 24px; }
        .sig-box { text-align: center; font-size: 10px; }
    </style>
</head>
<body>
    <table>
        <tr>
            <td style="width: 42%; vertical-align: top;">
                @if ($logoDataUri)
                    <img src="{{ $logoDataUri }}" alt="RIM Projects" style="height: 44px; width: auto;">
                @else
                    <div style="font-size: 18px; font-weight: bold; color: #0f1d36;">RIM PROJECTS</div>
                @endif
            </td>
            <td style="width: 58%; vertical-align: top;">
                <div class="doc-title">KWITANSI PEMBAYARAN</div>
                <div class="doc-sub">RIM KONSTRUKSI — PENERIMAAN TERMIN PROYEK</div>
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

    <div class="receipt-card">
        <table class="meta-table">
            <tr>
                <td class="meta-label">NO. KWITANSI</td>
                <td style="width: 12px;">:</td>
                <td><strong>{{ $payment->ref_no }}</strong> &nbsp; <span class="paid-badge">DITERIMA / LUNAS</span></td>
            </tr>
            <tr>
                <td class="meta-label">TANGGAL BAYAR</td>
                <td>:</td>
                <td>{{ $payment->payment_date->format('d-M-Y') }}</td>
            </tr>
            <tr>
                <td class="meta-label">TELAH DITERIMA DARI</td>
                <td>:</td>
                <td><strong>{{ $project->client_name }}</strong></td>
            </tr>
            <tr>
                <td class="meta-label">PROYEK KONSTRUKSI</td>
                <td>:</td>
                <td><strong>{{ $project->name }}</strong> ({{ $project->resolvedProjectCode() }})</td>
            </tr>
            <tr>
                <td class="meta-label">UNTUK PEMBAYARAN</td>
                <td>:</td>
                <td><strong>{{ $payment->term?->name ?? 'Termin Proyek Konstruksi' }}</strong></td>
            </tr>
            <tr>
                <td class="meta-label">REKENING PENERIMA</td>
                <td>:</td>
                <td>{{ $payment->account?->name ?? 'Kas/Bank Perusahaan' }}{{ $payment->reference_number ? " · Ref: {$payment->reference_number}" : '' }}</td>
            </tr>
            @if ($payment->notes)
                <tr>
                    <td class="meta-label">CATATAN</td>
                    <td>:</td>
                    <td>{{ $payment->notes }}</td>
                </tr>
            @endif
        </table>

        <div class="amount-box">
            <table>
                <tr>
                    <td style="font-size: 10px; letter-spacing: 0.5px;">JUMLAH DITERIMA</td>
                    <td style="text-align: right; font-size: 16px; font-weight: bold;">
                        Rp {{ number_format($payment->amount, 0, ',', '.') }}
                    </td>
                </tr>
            </table>
        </div>

        <div class="terbilang-box">
            <strong>Terbilang:</strong> {{ $terbilang }}
        </div>
    </div>

    <table class="footer-grid">
        <tr>
            <td style="width: 60%; vertical-align: bottom; font-size: 9.2px; color: #4b5563;">
                Kwitansi ini diterbitkan secara resmi oleh <strong>RIM Projects (Divisi Konstruksi)</strong> sebagai bukti sah penerimaan pembayaran termin proyek.
            </td>
            <td style="width: 40%; vertical-align: bottom;">
                <div class="sig-box">
                    Bandung, {{ $payment->payment_date->format('d-M-Y') }}<br>
                    <strong>FOUNDER</strong><br>
                    <div style="display: inline-block; position: relative; height: 80px; width: 160px; margin: 6px 0 4px;">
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
