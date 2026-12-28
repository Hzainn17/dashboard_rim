<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rekap & Slip Upah Pekerja — {{ $payroll->ref_no }}</title>
    <style>
        @page { margin: 14mm 14mm; }
        body { font-family: Helvetica, Arial, sans-serif; color: #1f2937; font-size: 9.8px; line-height: 1.45; }
        table { width: 100%; border-collapse: collapse; }
        .doc-title { font-size: 18px; font-weight: bold; letter-spacing: 1px; color: #0f1d36; text-align: right; }
        .doc-sub { font-size: 8.5px; font-weight: bold; letter-spacing: 0.6px; color: #c97a1a; text-align: right; margin-top: 2px; }
        .address-box { font-size: 8.3px; color: #4b5563; text-align: right; margin-top: 3px; line-height: 1.35; }
        .divider { border-top: 2px solid #0f1d36; margin: 10px 0 12px; }
        .meta-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 5px; padding: 10px 12px; margin-bottom: 12px; }
        .meta-box td { padding: 2.5px 4px; font-size: 9.5px; vertical-align: top; }
        .meta-label { width: 118px; font-weight: bold; color: #334155; }
        .items-table { margin-top: 6px; border: 1px solid #cbd5e1; }
        .items-table th { background: #0f1d36; color: #ffffff; padding: 6px 6px; font-size: 8.8px; text-align: left; }
        .items-table th.num, .items-table td.num { text-align: right; }
        .items-table td { padding: 6px 6px; border-top: 1px solid #e2e8f0; font-size: 9.1px; }
        .items-table tr.alt td { background: #f8fafc; }
        .items-table tr.total td { background: #eef2f7; font-weight: bold; border-top: 1.5px solid #0f1d36; }
        .summary-box { margin-top: 12px; background: #0f1d36; color: #ffffff; padding: 10px 14px; border-radius: 5px; }
        .terbilang-box { margin-top: 7px; background: #f8fafc; border: 1px solid #e2e8f0; border-left: 3px solid #c97a1a; padding: 7px 10px; font-style: italic; font-size: 9.3px; }
        .footer-grid { margin-top: 24px; }
        .sig-box { text-align: center; font-size: 9.3px; }
    </style>
</head>
<body>
    <table>
        <tr>
            <td style="width: 40%; vertical-align: top;">
                @if ($logoDataUri)
                    <img src="{{ $logoDataUri }}" alt="RIM Projects" style="height: 40px; width: auto;">
                @else
                    <div style="font-size: 16px; font-weight: bold; color: #0f1d36;">RIM PROJECTS</div>
                @endif
            </td>
            <td style="width: 60%; vertical-align: top;">
                <div class="doc-title">REKAP &amp; SLIP UPAH PEKERJA</div>
                <div class="doc-sub">RIM KONSTRUKSI — PEMBAYARAN UPAH MINGGUAN</div>
                <div class="address-box">
                    Jl. Edelweiss Blok D2. 4 Komplek Permata Biru, Cinunuk, Cileunyi, Bandung 40624<br>
                    0821-1857-0531 &nbsp;|&nbsp; rimprojects89@gmail.com
                </div>
            </td>
        </tr>
    </table>

    <div class="divider"></div>

    <div class="meta-box">
        <table>
            <tr>
                <td class="meta-label">NO. REFERENSI</td>
                <td style="width: 34%;">: <strong>{{ $payroll->ref_no }}</strong></td>
                <td class="meta-label">TANGGAL BAYAR</td>
                <td>: {{ $payroll->payment_date->format('d M Y') }}</td>
            </tr>
            <tr>
                <td class="meta-label">PROYEK</td>
                <td>: <strong>{{ $project->name }}</strong> ({{ $project->resolvedProjectCode() }})</td>
                <td class="meta-label">SUMBER DANA</td>
                <td>: {{ $payroll->account?->name ?? 'Kas/Bank Proyek' }}</td>
            </tr>
            <tr>
                <td class="meta-label">PERIODE KERJA</td>
                <td>: {{ $payroll->period_start->format('d M Y') }} s/d {{ $payroll->period_end->format('d M Y') }}</td>
                <td class="meta-label">JUMLAH PEKERJA</td>
                <td>: {{ $payroll->items->count() }} Orang</td>
            </tr>
            @if ($payroll->notes)
                <tr>
                    <td class="meta-label">CATATAN</td>
                    <td colspan="3">: {{ $payroll->notes }}</td>
                </tr>
            @endif
        </table>
    </div>

    <table class="items-table">
        <thead>
            <tr>
                <th style="width: 24px;">No</th>
                <th>Nama Pekerja</th>
                <th style="width: 72px;">Peran</th>
                <th class="num" style="width: 38px;">Hari</th>
                <th class="num" style="width: 38px;">Lmb</th>
                <th class="num">Upah Pokok</th>
                <th class="num">Lembur</th>
                <th class="num">Bonus</th>
                <th class="num">Kotor</th>
                <th class="num">PPh 21</th>
                <th class="num">Pot. Lain</th>
                <th class="num">Pot. Kasbon</th>
                <th class="num">Bersih</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($payroll->items as $idx => $item)
                <tr class="{{ $idx % 2 === 1 ? 'alt' : '' }}">
                    <td>{{ $idx + 1 }}</td>
                    <td><strong>{{ $item->worker_name }}</strong></td>
                    <td>{{ $item->role_label ?? '-' }}</td>
                    <td class="num">{{ rtrim(rtrim(number_format((float) $item->days_worked, 2, '.', ''), '0'), '.') ?: '0' }}</td>
                    <td class="num">{{ rtrim(rtrim(number_format((float) $item->overtime_hours, 2, '.', ''), '0'), '.') ?: '0' }}j</td>
                    <td class="num">{{ number_format((int) $item->base_wage, 0, ',', '.') }}</td>
                    <td class="num">{{ number_format((int) $item->overtime_wage, 0, ',', '.') }}</td>
                    <td class="num">{{ number_format((int) $item->bonus_amount, 0, ',', '.') }}</td>
                    <td class="num">{{ number_format((int) $item->gross_wage, 0, ',', '.') }}</td>
                    <td class="num">{{ number_format((int) $item->pph21_amount, 0, ',', '.') }}</td>
                    <td class="num">{{ number_format((int) $item->other_deduction, 0, ',', '.') }}</td>
                    <td class="num" style="color: {{ $item->kasbon_deduction > 0 ? '#b91c1c' : '#64748b' }};">
                        {{ $item->kasbon_deduction > 0 ? '-'.number_format((int) $item->kasbon_deduction, 0, ',', '.') : '0' }}
                    </td>
                    <td class="num"><strong>{{ number_format((int) $item->net_wage, 0, ',', '.') }}</strong></td>
                </tr>
            @endforeach
            <tr class="total">
                <td colspan="8" style="text-align: right;">TOTAL KESELURUHAN</td>
                <td class="num">{{ number_format((int) $payroll->gross_total, 0, ',', '.') }}</td>
                <td class="num">{{ number_format((int) $payroll->pph21_total, 0, ',', '.') }}</td>
                <td class="num">{{ number_format((int) $payroll->other_deduction_total, 0, ',', '.') }}</td>
                <td class="num" style="color: #b91c1c;">
                    {{ $payroll->kasbon_deduction_total > 0 ? '-'.number_format((int) $payroll->kasbon_deduction_total, 0, ',', '.') : '0' }}
                </td>
                <td class="num">{{ number_format((int) $payroll->net_paid_total, 0, ',', '.') }}</td>
            </tr>
        </tbody>
    </table>

    <div class="summary-box">
        <table>
            <tr>
                <td style="font-size: 9.8px; letter-spacing: 0.4px;">TOTAL KAS DIBAYARKAN (NETO)</td>
                <td style="text-align: right; font-size: 15px; font-weight: bold;">
                    Rp {{ number_format((int) $payroll->net_paid_total, 0, ',', '.') }}
                </td>
            </tr>
        </table>
    </div>

    <div class="terbilang-box">
        <strong>Terbilang:</strong> {{ $terbilang }}
    </div>

    <table class="footer-grid">
        <tr>
            <td style="width: 50%; vertical-align: bottom; font-size: 8.8px; color: #475569;">
                Potongan kasbon otomatis melunasi saldo kasbon pekerja secara FIFO pada proyek ini.<br>
                Dicatat oleh: <strong>{{ $payroll->creator?->name ?? 'Admin Konstruksi' }}</strong>
            </td>
            <td style="width: 25%; vertical-align: bottom;">
                <div class="sig-box">
                    Penerima / Mandor<br>
                    <div style="height: 62px;"></div>
                    <strong style="border-top: 1px solid #374151; padding-top: 3px; display: inline-block; min-width: 110px;">
                        ( ............................ )
                    </strong>
                </div>
            </td>
            <td style="width: 25%; vertical-align: bottom;">
                <div class="sig-box">
                    Bandung, {{ $payroll->payment_date->format('d M Y') }}<br>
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
                </div>
            </td>
        </tr>
    </table>
</body>
</html>
