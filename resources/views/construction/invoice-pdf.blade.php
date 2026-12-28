<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Invoice Konstruksi — {{ $invoiceNo }}</title>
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
        .meta-table td { padding: 2.5px 4px; vertical-align: top; font-size: 10px; }
        .meta-label { width: 115px; font-weight: bold; color: #374151; }
        .items-table { margin-top: 14px; }
        .items-table th { background: #0f2744; color: #ffffff; padding: 7px 8px; font-size: 9px; text-transform: uppercase; letter-spacing: 0.4px; text-align: left; }
        .items-table th.right, .items-table td.right { text-align: right; }
        .items-table th.center, .items-table td.center { text-align: center; }
        .items-table td { padding: 8px; border-bottom: 1px solid #e5e7eb; vertical-align: top; font-size: 10px; }
        .summary-table { margin-top: 12px; }
        .summary-table td { padding: 5px 8px; font-size: 10px; }
        .paid-row td { background: #ecfdf5; color: #065f46; }
        .active-row td { background: #fffbeb; color: #92400e; font-weight: bold; }
        .due-row td { font-weight: bold; font-size: 11px; background: #0f2744; color: #ffffff; padding: 8px; }
        .terbilang-box { margin-top: 8px; padding: 7px 12px; background: #f2f6fb; border: 1px dashed #d97706; font-style: italic; font-weight: bold; color: #1f2937; font-size: 9.8px; }
        .footer-grid { margin-top: 24px; }
        .bank-box { background: #f8fafc; border: 1px solid #cbd5e1; border-left: 3px solid #d97706; padding: 10px 12px; border-radius: 4px; font-size: 9.2px; }
        .bank-box h4 { margin: 0 0 5px; font-size: 9.5px; color: #0f2744; letter-spacing: 0.4px; }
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
                <div class="doc-title">INVOICE</div>
                <div class="division-pill">DIVISI KONSTRUKSI &middot; PEMBANGUNAN</div>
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
    <div class="divider-accent"></div>

    <table class="meta-table">
        <tr>
            <td class="meta-label">INVOICE NO.</td>
            <td style="width: 10px;">:</td>
            <td><strong>{{ $invoiceNo }}</strong></td>
            <td class="meta-label" style="text-align: right; width: 120px;">TERMIN</td>
            <td style="width: 10px;">:</td>
            <td style="width: 150px;"><strong>{{ $term->name }}</strong></td>
        </tr>
        <tr>
            <td class="meta-label">BILL TO</td>
            <td>:</td>
            <td><strong>{{ $project->client_name }}</strong></td>
            <td class="meta-label" style="text-align: right;">DATE</td>
            <td>:</td>
            <td>{{ $issuedDate->format('d-M-Y') }}</td>
        </tr>
        <tr>
            <td class="meta-label">NO. WHATSAPP</td>
            <td>:</td>
            <td>{{ $project->client_phone ?: '-' }}</td>
            <td class="meta-label" style="text-align: right;">DUE DATE</td>
            <td>:</td>
            <td>{{ $term->target_date ? $term->target_date->format('d-M-Y') : 'Sesuai Kesepakatan' }}</td>
        </tr>
        <tr>
            <td class="meta-label">PROJECT NAME</td>
            <td>:</td>
            <td colspan="4">{{ $project->name }} ({{ $project->resolvedProjectCode() }})</td>
        </tr>
    </table>

    <table class="items-table">
        <thead>
            <tr>
                <th style="width: 40%;">Uraian Termin</th>
                <th class="center" style="width: 10%;">Persen</th>
                <th class="right" style="width: 17%;">Nilai Termin</th>
                <th class="right" style="width: 16%;">Terbayar</th>
                <th class="right" style="width: 17%;">Sisa Tagihan</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td>
                    <strong>{{ $term->name }}</strong>
                    @if ($term->notes)
                        <div style="font-size: 9px; color: #64748b; margin-top: 2px;">{{ $term->notes }}</div>
                    @endif
                </td>
                <td class="center">{{ $term->percentage > 0 ? rtrim(rtrim(number_format($term->percentage, 2, '.', ''), '0'), '.').'%' : '—' }}</td>
                <td class="right">Rp {{ number_format($term->amount, 0, ',', '.') }}</td>
                <td class="right" style="color: #065f46;">Rp {{ number_format($paidAmount, 0, ',', '.') }}</td>
                <td class="right"><strong>Rp {{ number_format($remainingAmount, 0, ',', '.') }}</strong></td>
            </tr>
        </tbody>
    </table>

    <table class="summary-table">
        <tr style="font-weight: bold; background: #f2f6fb;">
            <td style="width: 68%; text-align: right; color: #0f2744;">TOTAL NILAI KONTRAK KONSTRUKSI</td>
            <td style="width: 32%; text-align: right; color: #0f2744;">Rp {{ number_format((int) ($project->estimated_budget ?? 0), 0, ',', '.') }}</td>
        </tr>
        @foreach ($allTerms as $st)
            <tr class="{{ $st['is_paid'] ? 'paid-row' : ($st['id'] === $term->id ? 'active-row' : '') }}">
                <td style="text-align: right;">
                    {{ strtoupper($st['name']) }}
                    @if ($st['is_paid'])
                        — [PAID]{{ $st['last_paid_formatted'] ? " ({$st['last_paid_formatted']})" : '' }}
                    @elseif ($st['paid_amount'] > 0)
                        — [SEBAGIAN: Rp {{ number_format($st['paid_amount'], 0, ',', '.') }}]
                    @endif
                </td>
                <td style="text-align: right;">Rp {{ number_format($st['amount'], 0, ',', '.') }}</td>
            </tr>
        @endforeach
        <tr class="due-row">
            <td style="text-align: right;">
                {{ $remainingAmount > 0 ? 'TOTAL TAGIHAN JATUH TEMPO SAAT INI' : 'TOTAL TERMIN (LUNAS)' }}
                ({{ strtoupper($term->name) }})
            </td>
            <td style="text-align: right;">Rp {{ number_format($billedAmount, 0, ',', '.') }}</td>
        </tr>
    </table>

    <div class="terbilang-box">
        --- {{ $terbilang }} ---
    </div>

    @php
        $accountsWithNumber = ($bankAccounts ?? collect())->filter(fn ($acc) => ! empty($acc->account_number));
    @endphp

    <table class="footer-grid">
        <tr>
            <td style="width: 62%; vertical-align: bottom; padding-right: 14px;">
                <div class="bank-box">
                    <h4>PAYMENT VIA TRANSFER TO</h4>
                    @if ($accountsWithNumber->isNotEmpty())
                        @foreach ($accountsWithNumber as $acc)
                            <strong>{{ strtoupper($acc->bank_name ?: $acc->name) }}</strong> : {{ $acc->account_number }} (a.n {{ $acc->account_holder ?: $acc->name }})<br>
                        @endforeach
                    @else
                        <strong>BANK BNI</strong> : 1852963974 (a.n CV RIM PROJECTS)<br>
                        <strong>BANK BRI</strong> : 0749 0105 1617 533 (a.n Rahman Hakim)<br>
                        <strong>BANK MANDIRI</strong> : 1310016471387 (a.n Rahman Hakim)<br>
                        <strong>BANK BCA</strong> : 7751201790 (a.n Annisa Intan Kencana)
                    @endif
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
