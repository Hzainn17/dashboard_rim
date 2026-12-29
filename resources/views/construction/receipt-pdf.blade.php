<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Kwitansi Konstruksi — {{ $payment->ref_no }}</title>
    <style>
        @page { margin: 14mm 15mm; }
        body { font-family: Helvetica, Arial, sans-serif; color: #1f2937; font-size: 10.5px; line-height: 1.45; }
        table { width: 100%; border-collapse: collapse; }
        .header-table td { vertical-align: top; }
        .doc-title { font-size: 20px; font-weight: bold; letter-spacing: 1.2px; color: #0f2744; text-align: right; }
        .division-pill {
            display: inline-block;
            margin-top: 3px;
            padding: 2px 9px;
            border-radius: 10px;
            background: #fffbeb;
            border: 1px solid #d97706;
            color: #b45309;
            font-size: 8px;
            font-weight: bold;
            letter-spacing: 0.7px;
            text-transform: uppercase;
        }
        .address-box { font-size: 9px; color: #4b5563; text-align: right; margin-top: 5px; line-height: 1.4; }
        .divider { border-top: 2.5px solid #0f2744; margin: 12px 0 1px; }
        .divider-accent { border-top: 1px solid #d97706; margin: 0 0 12px; }
        .meta-table td { padding: 3px 4px; vertical-align: top; font-size: 10px; }
        .meta-label { width: 125px; font-weight: bold; color: #374151; }
        .amount-box { margin-top: 16px; border: 2px solid #0f2744; border-radius: 6px; padding: 14px 16px; background: #f2f6fb; }
        .amount-label { font-size: 9.5px; font-weight: bold; letter-spacing: 0.6px; color: #0f2744; text-transform: uppercase; }
        .amount-value { font-size: 22px; font-weight: bold; color: #0f2744; margin-top: 4px; }
        .terbilang-box { margin-top: 10px; padding: 8px 12px; background: #ffffff; border: 1px dashed #d97706; font-style: italic; font-weight: bold; color: #1f2937; font-size: 10.5px; }
        .desc-box { margin-top: 14px; border: 1px solid #cbd5e1; border-radius: 4px; padding: 12px 14px; background: #ffffff; }
        .desc-label { font-size: 9px; font-weight: bold; color: #64748b; letter-spacing: 0.5px; text-transform: uppercase; margin-bottom: 4px; }
        .paid-stamp { display: inline-block; margin-top: 8px; padding: 3px 10px; background: #d1fae5; color: #065f46; border: 1px solid #10b981; border-radius: 4px; font-size: 9.5px; font-weight: bold; letter-spacing: 0.5px; }
        .footer-grid { margin-top: 28px; }
        .contact-box { background: #f8fafc; border: 1px solid #cbd5e1; border-left: 3px solid #d97706; padding: 10px 12px; border-radius: 4px; font-size: 9.5px; color: #374151; }
        .sig-box { text-align: center; font-size: 10px; }
        .sig-space { height: 54px; }
    </style>
</head>
<body>
    <table class="header-table">
        <tr>
            <td style="width: 42%;">
                @if ($logoDataUri)
                    <img src="{{ $logoDataUri }}" alt="RIM Projects" style="height: 46px; width: auto;">
                @else
                    <div style="font-size: 18px; font-weight: bold; color: #0f2744;">RIM PROJECTS</div>
                @endif
            </td>
            <td style="width: 58%; text-align: right;">
                <div class="doc-title">KWITANSI</div>
                <div class="division-pill">DIVISI KONSTRUKSI &middot; PEMBANGUNAN</div>
                <div class="address-box">
                    <strong>ADDRESS</strong><br>
                    Jl. Edelweiss Blok D2. 4 Komplek Permata Biru<br>
                    Desa Cinunuk, Kec. Cileunyi, Kota Bandung, Jawa Barat 40624
                </div>
            </td>
        </tr>
    </table>

    <div class="divider"></div>
    <div class="divider-accent"></div>

    <table class="meta-table">
        <tr>
            <td class="meta-label">NO. KWITANSI</td>
            <td style="width: 10px;">:</td>
            <td><strong>{{ $payment->ref_no }}</strong></td>
            <td class="meta-label" style="text-align: right; width: 125px;">TAHAP / TERMIN</td>
            <td style="width: 10px;">:</td>
            <td style="width: 145px;"><strong>{{ $payment->term?->name ?? 'Termin Proyek' }}</strong></td>
        </tr>
        <tr>
            <td class="meta-label">RECEIVED FROM</td>
            <td>:</td>
            <td><strong>{{ $project->client_name }}</strong></td>
            <td class="meta-label" style="text-align: right;">DATE</td>
            <td>:</td>
            <td>{{ $payment->payment_date->format('d-M-Y') }}</td>
        </tr>
        <tr>
            <td class="meta-label">NO. WHATSAPP</td>
            <td>:</td>
            <td>{{ $project->client_phone ?: '-' }}</td>
            <td class="meta-label" style="text-align: right;">KODE PROYEK</td>
            <td>:</td>
            <td><strong>{{ $project->resolvedProjectCode() }}</strong></td>
        </tr>
        <tr>
            <td class="meta-label">PROJECT NAME</td>
            <td>:</td>
            <td colspan="4">{{ $project->name }}</td>
        </tr>
        <tr>
            <td class="meta-label">REKENING PENERIMA</td>
            <td>:</td>
            <td colspan="4">
                {{ $payment->account?->name ?? 'Kas/Bank Perusahaan' }}
                @if ($payment->account?->bank_name && stripos((string) $payment->account->name, (string) $payment->account->bank_name) === false)
                    ({{ $payment->account->bank_name }})
                @endif
            </td>
        </tr>
        @if ($payment->reference_number)
            <tr>
                <td class="meta-label">NO. REFERENSI</td>
                <td>:</td>
                <td colspan="4">{{ $payment->reference_number }}</td>
            </tr>
        @endif
    </table>

    <div class="amount-box">
        <div class="amount-label">JUMLAH PEMBAYARAN</div>
        <div class="amount-value">Rp {{ number_format($payment->amount, 0, ',', '.') }}</div>
        <div class="terbilang-box">
            --- {{ $terbilang }} ---
        </div>
    </div>

    <div class="desc-box">
        <div class="desc-label">DESCRIPTION</div>
        <div>
            Pembayaran Termin Proyek Konstruksi Tahap <strong>{{ $payment->term?->name ?? 'Termin Proyek' }}</strong>
            untuk Proyek <strong>{{ $project->name }}</strong> ({{ $project->resolvedProjectCode() }}).
            @if ($payment->notes)
                <div style="margin-top: 5px; font-size: 9.8px; color: #475569;">
                    <strong>Catatan:</strong> {{ $payment->notes }}
                </div>
            @endif
        </div>
        <div class="paid-stamp">
            PAID &middot; {{ $payment->payment_date->format('d-M-Y') }}
        </div>
    </div>

    <table class="footer-grid">
        <tr>
            <td style="width: 55%; vertical-align: bottom; padding-right: 14px;">
                <div class="contact-box">
                    <strong style="color: #0f2744;">CONTACT RIM KONSTRUKSI</strong><br>
                    WhatsApp : 0821-1857-0531<br>
                    Instagram : @rimprojects89_<br>
                    Email : rimprojects89@gmail.com
                </div>
            </td>
            <td style="width: 45%; vertical-align: bottom;">
                <div class="sig-box">
                    @if ($showSignature ?? true)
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
                    @else
                        <div style="height: 68px;"></div>
                        <span style="border-top: 1px dotted #94a3b8; padding-top: 5px; display: inline-block; min-width: 150px; font-size: 9px; color: #64748b; letter-spacing: 0.4px;">
                            RIM PROJECTS
                        </span>
                    @endif
                </div>
            </td>
        </tr>
    </table>
</body>
</html>
