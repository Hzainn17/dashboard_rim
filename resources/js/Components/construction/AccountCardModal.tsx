import * as React from 'react';
import { useEffect, useState } from 'react';
import { useForm } from '@inertiajs/react';
import {
    Eye,
    EyeOff,
    Info,
    Landmark,
    ReceiptText,
    X,
} from 'lucide-react';
import {
    BankCardAccount,
    CARD_COLOR_PRESETS,
    getBankCardTheme,
} from '@/Components/construction/BankCardWallet';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';

interface AccountCardModalProps {
    open: boolean;
    account?: BankCardAccount | null;
    defaultAccountType?: 'bank' | 'petty_cash';
    defaultProjectId?: string;
    onClose: () => void;
}

export function AccountCardModal({
    open,
    account = null,
    defaultAccountType = 'bank',
    defaultProjectId = '',
    onClose,
}: AccountCardModalProps) {
    const isEdit = Boolean(account);
    const [showPreviewBalance, setShowPreviewBalance] = useState(true);

    const form = useForm({
        name: '',
        account_type: defaultAccountType as 'bank' | 'petty_cash',
        instrument_type: (defaultAccountType === 'petty_cash' ? 'cash' : 'bank') as 'bank' | 'ewallet' | 'cash',
        card_color: defaultAccountType === 'petty_cash' ? 'orange' : 'indigo',
        bank_name: '',
        account_number: '',
        account_holder: '',
        opening_balance: 0,
        project_id: defaultProjectId,
        notes: '',
    });

    useEffect(() => {
        if (!open) {
            return;
        }
        setShowPreviewBalance(true);
        if (account) {
            form.setData({
                name: account.name || '',
                account_type: account.account_type || 'bank',
                instrument_type: ((account.instrument_type || (account.account_type === 'petty_cash' ? 'cash' : 'bank')) as 'bank' | 'ewallet' | 'cash'),
                card_color: account.card_color || (account.account_type === 'petty_cash' ? 'orange' : 'indigo'),
                bank_name: account.bank_name || '',
                account_number: account.account_number || '',
                account_holder: account.account_holder || '',
                opening_balance: Number(account.opening_balance ?? 0),
                project_id: account.project_id ? String(account.project_id) : '',
                notes: account.notes || '',
            });
        } else {
            form.setData({
                name: '',
                account_type: defaultAccountType,
                instrument_type: defaultAccountType === 'petty_cash' ? 'cash' : 'bank',
                card_color: defaultAccountType === 'petty_cash' ? 'orange' : 'indigo',
                bank_name: defaultAccountType === 'petty_cash' ? 'Kas Lapangan' : '',
                account_number: '',
                account_holder: '',
                opening_balance: 0,
                project_id: defaultProjectId,
                notes: '',
            });
        }
        form.clearErrors();
    }, [open, account?.id, defaultAccountType, defaultProjectId]);

    if (!open) {
        return null;
    }

    const previewTheme = getBankCardTheme(
        form.data.bank_name,
        form.data.name,
        form.data.account_type,
        0,
        form.data.card_color,
    );

    const previewBalance = account
        ? (account.balance ?? 0) - Number(account.opening_balance ?? 0) + Number(form.data.opening_balance || 0)
        : Number(form.data.opening_balance || 0);

    const formattedOpening = `Rp ${Math.round(Number(form.data.opening_balance || 0)).toLocaleString('id-ID')}`;

    const handleOpeningChange = (raw: string) => {
        const digits = raw.replace(/[^\d]/g, '');
        form.setData('opening_balance', digits ? Number(digits) : 0);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (isEdit && account) {
            form.put(route('construction.accounts.update', account.id), {
                preserveScroll: true,
                onSuccess: () => onClose(),
            });
        } else {
            form.post(route('construction.accounts.store'), {
                preserveScroll: true,
                onSuccess: () => onClose(),
            });
        }
    };

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="max-h-[92vh] w-full max-w-[660px] overflow-y-auto rounded-3xl border border-slate-200/80 bg-[#F4F7FB] p-5 shadow-2xl"
            >
                {/* Modal Header */}
                <div className="mb-4 flex items-start justify-between gap-3 px-1">
                    <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-[#0B66B8] shadow-2xs">
                            <Landmark className="h-5 w-5" />
                        </span>
                        <div>
                            <h2 className="text-lg font-bold tracking-tight text-slate-900">
                                {isEdit ? 'Edit Rekening' : 'Tambah Rekening'}
                            </h2>
                            <p className="text-xs text-slate-500">
                                {isEdit
                                    ? 'Perbarui informasi rekening atau sesuaikan saldo awal Anda.'
                                    : 'Tambahkan rekening bank atau kas operasional perusahaan.'}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup"
                        className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Section 1: Identitas Rekening */}
                    <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                                <ReceiptText className="h-3.5 w-3.5" />
                            </span>
                            Identitas Rekening
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-slate-700">
                                Nama Akun
                            </label>
                            <input
                                type="text"
                                required
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                placeholder="Contoh: Annisa Intan Kencana / BCA Operasional"
                                className="mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3.5 text-sm font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                            />
                            {form.errors.name && (
                                <p className="mt-1 text-[11px] font-medium text-rose-600">{form.errors.name}</p>
                            )}
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Jenis
                                </label>
                                <select
                                    value={form.data.instrument_type}
                                    onChange={(e) =>
                                        form.setData('instrument_type', e.target.value as 'bank' | 'ewallet' | 'cash')
                                    }
                                    className="mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                >
                                    <option value="bank">Rekening Bank</option>
                                    <option value="ewallet">E-Wallet / Dompet Digital</option>
                                    <option value="cash">Kas Tunai</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Dipakai untuk
                                </label>
                                <select
                                    value={form.data.account_type}
                                    onChange={(e) =>
                                        form.setData('account_type', e.target.value as 'bank' | 'petty_cash')
                                    }
                                    className="mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                >
                                    <option value="bank">Rekening operasional</option>
                                    <option value="petty_cash">Kas kecil / lapangan</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Nama Bank / Mitra
                                </label>
                                <input
                                    type="text"
                                    value={form.data.bank_name}
                                    onChange={(e) => form.setData('bank_name', e.target.value)}
                                    placeholder="Contoh: Bank BCA, Bank Mandiri"
                                    className="mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3.5 text-xs font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Nomor Rekening
                                </label>
                                <input
                                    type="text"
                                    value={form.data.account_number}
                                    onChange={(e) => form.setData('account_number', e.target.value)}
                                    placeholder="Contoh: 7751201790"
                                    className="mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3.5 font-mono text-xs font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-slate-700">
                                Saldo Awal
                            </label>
                            <input
                                type="text"
                                inputMode="numeric"
                                value={formattedOpening}
                                onChange={(e) => handleOpeningChange(e.target.value)}
                                className="font-num mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3.5 text-sm font-bold text-slate-800 outline-none transition focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                            />
                            <p className="mt-1.5 text-[11px] text-slate-400">
                                Jumlah saldo bank Anda saat ini. Saldo ini jadi acuan untuk semua transaksi.
                            </p>
                        </div>
                    </div>

                    {/* Section 2: Visual & Personalisasi */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                        <div className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-800">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                                <Info className="h-3.5 w-3.5" />
                            </span>
                            Visual &amp; Personalisasi
                        </div>

                        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-2 md:divide-x md:divide-slate-100">
                            {/* Left: PRATINJAU */}
                            <div className="flex flex-col items-center">
                                <p className="mb-2.5 text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase">
                                    Pratinjau
                                </p>
                                <div
                                    className={cn(
                                        'relative h-[146px] w-full max-w-[270px] overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-white shadow-lg transition-all duration-300',
                                        previewTheme.gradient,
                                    )}
                                >
                                    {/* Subtle concentric arcs matching Holsite */}
                                    <div className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full border border-white/15" />
                                    <div className="pointer-events-none absolute -bottom-16 -right-4 h-44 w-44 rounded-full border border-white/10" />
                                    <div
                                        className={cn(
                                            'pointer-events-none absolute -right-6 -bottom-8 h-28 w-28 rounded-full blur-2xl',
                                            previewTheme.orb,
                                        )}
                                    />

                                    <div className="relative z-10 flex h-full flex-col justify-between">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="truncate text-[12px] font-bold text-white">
                                                    {form.data.bank_name.trim() ||
                                                        (form.data.account_type === 'petty_cash'
                                                            ? 'Kas Kecil'
                                                            : 'Rekening Bank')}
                                                </p>
                                                <p className="mt-0.5 truncate font-mono text-[10px] text-white/75">
                                                    {form.data.account_number.trim() || account?.code || ''}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setShowPreviewBalance((v) => !v)}
                                                aria-label={showPreviewBalance ? 'Sembunyikan saldo' : 'Tampilkan saldo'}
                                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                                            >
                                                {showPreviewBalance ? (
                                                    <Eye className="h-3.5 w-3.5" />
                                                ) : (
                                                    <EyeOff className="h-3.5 w-3.5" />
                                                )}
                                            </button>
                                        </div>

                                        <div>
                                            <p className="text-[10px] text-white/75">Saldo saat ini</p>
                                            <p className="font-num mt-0.5 truncate text-[18px] font-bold tracking-tight text-white">
                                                {showPreviewBalance ? formatRp(previewBalance) : 'Rp ••••••••'}
                                            </p>
                                        </div>

                                        <p className="truncate text-[11px] font-semibold text-white/95">
                                            {form.data.name.trim() || 'Nama Akun'}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Right: PILIH WARNA KARTU (5x2 circular swatches) */}
                            <div className="flex flex-col items-center md:pl-6">
                                <p className="mb-3.5 text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase">
                                    Pilih Warna Kartu
                                </p>
                                <div className="grid grid-cols-5 gap-3">
                                    {CARD_COLOR_PRESETS.map((preset) => {
                                        const active = form.data.card_color === preset.key;
                                        return (
                                            <button
                                                key={preset.key}
                                                type="button"
                                                title={preset.label}
                                                aria-label={`Warna kartu ${preset.label}`}
                                                onClick={() => form.setData('card_color', preset.key)}
                                                className={cn(
                                                    'h-9 w-9 rounded-full shadow-xs transition hover:scale-105',
                                                    preset.swatchClass,
                                                    active && 'ring-2 ring-[#0B66B8] ring-offset-2',
                                                )}
                                            />
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Footer Action Bar */}
                    <div className="flex items-center justify-end gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
                        <button
                            type="button"
                            onClick={onClose}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            <X className="h-3.5 w-3.5 text-rose-500" />
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={form.processing}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0B66B8] to-[#0A4E94] px-5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
                        >
                            {form.processing
                                ? 'Menyimpan...'
                                : isEdit
                                  ? 'Simpan Perubahan'
                                  : 'Simpan Rekening'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
