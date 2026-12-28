<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Invoice Konstruksi — {{ $invoiceNo }}</title>
    <style>
        @page { margin: 16mm 16mm; }
        body { font-family: Helvetica, Arial, sans-serif; color: #1f2937; font-size: 10.2px; line-height: 1.48; }
        table { width: 100%; border-collapse: collapse; }
        .doc-title { font-size: 20px; font-weight: bold; letter-spacing: 1.2px; color: #0f1d36; text-align: right; }
        .doc-sub { font-size: 9px; font-weight: bold; letter-spacing: 0.6px; color: #c97a1a; text-align: right; margin-top: 2px; }
        .address-box { font-size: 8.6px; color: #4b5563; text-align: right; margin-top: 4px; line-height: 1.4; }
        .divider { border-top: 2px solid #0f1d36; margin: 12px 0; }
        .info-grid { margin-bottom: 14px; }
        .info-card { border: 1px solid #cbd5e1; border-radius: 5px; padding: 10px 12px; background: #f8fafc; vertical-align: top; }
        .info-label { font-size: 8.2px; font-weight: bold; letter-spacing: 0.5px; color: #64748b; text-transform: uppercase; margin-bottom: 4px; }
        .meta-row td { padding: 2.5px 0; font-size: 9.8px; vertical-align: top; }
        .meta-key { width: 115px; font-weight: bold; color: #374151; }
        .badge-paid { display: inline-block; background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; font-size: 8.5px; font-weight: bold; padding: 2px 8px; border-radius: 10px; }
        .badge-partial { display: inline-block; background: #fffbeb; color: #92400e; border: 1px solid #fcd34d; font-size: 8.5px; font-weight: bold; padding: 2px 8px; border-radius: 10px; }
        .badge-unpaid { display: inline-block; background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; font-size: 8.5px; font-weight: bold; padding: 2px 8px; border-radius: 10px; }
        .items-table { margin-top: 8px; border: 1px solid #cbd5e1; }
        .items-table th { background: #0f1d36; color: #ffffff; padding: 8px 9px; font-size: 8.8px; letter-spacing: 0.4px; text-transform: uppercase; text-align: left; }
        .items-table td { padding: 9px; border-top: 1px solid #e2e8f0; font-size: 9.8px; vertical-align: top; }
        .text-right { text-align: right; }
        .amount-box { margin-top: 12px; background: #0f1d36; color: #ffffff; padding: 11px 14px; border-radius: 5px; }
        .terbilang-box { margin-top: 8px; background: #f8fafc; border: 1px solid #e2e8f0; border-left: 3px solid #c97a1a; padding: 8px 12px; font-style: italic; font-size: 9.8px; color: #1f2937; }
        .bank-box { margin-top: 14px; border: 1px dashed #94a3b8; border-radius: 5px; padding: 10px 12px; background: #f8fafc; font-size: 9.6px; }
        .footer-grid { margin-top: 24px; }
        .sig-box { text-align: center; font-size: 9.8px; }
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
                <div class="doc-title">INVOICE TAGIHAN</div>
                <div class="doc-sub">RIM KONSTRUKSI — PENAGIHAN TERMIN PROYEK</div>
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

    <table class="info-grid">
        <tr>
            <td style="width: 52%; padding-right: 8px; vertical-align: top;">
                <div class="info-card">
                    <div class="info-label">Ditagihkan Kepada</div>
                    <div style="font-size: 12px; font-weight: bold; color: #0f1d36;">{{ $project->client_name }}</div>
                    @if ($project->client_phone)
                        <div style="font-size: 9.5px; color: #475569; margin-top: 2px;">Telp: {{ $project->client_phone }}</div>
                    @endif
                    <div style="font-size: 9.5px; color: #475569; margin-top: 6px;">
                        <strong>Proyek:</strong> {{ $project->name }} ({{ $project->resolvedProjectCode() }})
                    </div>
                    @if ($project->cleanLocation())
                        <div style="font-size: 9.2px; color: #64748b; margin-top: 2px;">{{ $project->cleanLocation() }}</div>
                    @endif
                </div>
            </td>
            <td style="width: 48%; padding-left: 8px; vertical-align: top;">
                <div class="info-card">
                    <div class="info-label">Informasi Invoice</div>
                    <table class="meta-row">
                        <tr>
                            <td class="meta-key">NO. INVOICE</td>
                            <td style="width: 10px;">:</td>
                            <td><strong>{{ $invoiceNo }}</strong></td>
                        </tr>
                        <tr>
                            <td class="meta-key">TANGGAL TERBIT</td>
                            <td>:</td>
                            <td>{{ $issuedDate->format('d-M-Y') }}</td>
                        </tr>
                        <tr>
                            <td class="meta-key">JATUH TEMPO</td>
                            <td>:</td>
                            <td>{{ $term->target_date ? $term->target_date->format('d-M-Y') : 'Sesuai Kesepakatan' }}</td>
                        </tr>
                        <tr>
                            <td class="meta-key">STATUS</td>
                            <td>:</td>
                            <td>
                                @if ($status === 'paid')
                                    <span class="badge-paid">LUNAS</span>
                                @elseif ($status === 'partial')
                                    <span class="badge-partial">SEBAGIAN</span>
                                @else
                                    <span class="badge-unpaid">BELUM LUNAS</span>
                                @endif
                            </td>
                        </tr>
                    </table>
                </div>
            </td>
        </tr>
    </table>

    <table class="items-table">
        <thead>
            <tr>
                <th>Uraian Termin</th>
                <th class="text-right" style="width: 68px;">Persen</th>
                <th class="text-right" style="width: 112px;">Nilai Termin</th>
                <th class="text-right" style="width: 112px;">Sudah Diterima</th>
                <th class="text-right" style="width: 112px;">Sisa Tagihan</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td>
                    <strong>{{ $term->name }}</strong>
                    @if ($term->notes)
                        <div style="font-size: 8.8px; color: #64748b; margin-top: 3px;">{{ $term->notes }}</div>
                    @endif
                </td>
                <td class="text-right">{{ $term->percentage > 0 ? number_format($term->percentage, 0).'%' : '—' }}</td>
                <td class="text-right">Rp {{ number_format($term->amount, 0, ',', '.') }}</td>
                <td class="text-right" style="color: #065f46;">Rp {{ number_format($paidAmount, 0, ',', '.') }}</td>
                <td class="text-right"><strong>Rp {{ number_format($remainingAmount, 0, ',', '.') }}</strong></td>
            </tr>
        </tbody>
    </table>

    <div class="amount-box">
        <table>
            <tr>
                <td style="font-size: 10px; letter-spacing: 0.5px;">
                    {{ $remainingAmount > 0 ? 'TOTAL TAGIHAN' : 'TOTAL TERMIN (LUNAS)' }}
                </td>
                <td style="text-align: right; font-size: 16px; font-weight: bold;">
                    Rp {{ number_format($billedAmount, 0, ',', '.') }}
                </td>
            </tr>
        </table>
    </div>

    <div class="terbilang-box">
        <strong>Terbilang:</strong> {{ $terbilang }}
    </div>

    @if ($bankAccount)
        <div class="bank-box">
            <div style="font-size: 8.5px; font-weight: bold; letter-spacing: 0.5px; color: #0f1d36; text-transform: uppercase; margin-bottom: 4px;">
                Instruksi Pembayaran Transfer
            </div>
            <div>
                Bank: <strong>{{ $bankAccount->bank_name ?: $bankAccount->name }}</strong>
                @if ($bankAccount->account_number)
                    &nbsp;|&nbsp; No. Rekening: <strong>{{ $bankAccount->account_number }}</strong>
                @endif
            </div>
            <div style="margin-top: 2px;">
                Atas Nama: <strong>{{ $bankAccount->account_holder ?: $bankAccount->name }}</strong>
            </div>
            <div style="font-size: 8.6px; color: #64748b; margin-top: 4px;">
                Mohon cantumkan nomor invoice <strong>{{ $invoiceNo }}</strong> pada berita transfer dan kirimkan bukti pembayaran kepada tim kami.
            </div>
        </div>
    @endif

    <table class="footer-grid">
        <tr>
            <td style="width: 60%; vertical-align: bottom; font-size: 9px; color: #4b5563;">
                Invoice ini diterbitkan secara resmi oleh <strong>RIM Projects (Divisi Konstruksi)</strong>.<br>
                Nilai kontrak keseluruhan: <strong>Rp {{ number_format((int) ($project->estimated_budget ?? 0), 0, ',', '.') }}</strong>.
            </td>
            <td style="width: 40%; vertical-align: bottom;">
                <div class="sig-box">
                    Bandung, {{ $issuedDate->format('d-M-Y') }}<br>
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
