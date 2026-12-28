import * as React from 'react';
import { useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Wifi } from 'lucide-react';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';

export interface BankCardAccount {
    id: number;
    code: string;
    name: string;
    account_type: 'bank' | 'petty_cash';
    instrument_type?: string | null;
    card_color?: string | null;
    bank_name: string | null;
    account_number: string | null;
    account_holder?: string | null;
    opening_balance?: number;
    balance: number;
    project_id?: number | null;
    notes?: string | null;
    allocations: Array<{
        key: string;
        code: string;
        label: string;
        project_id: number | null;
        balance: number;
    }>;
}

export interface CardColorPreset {
    key: string;
    label: string;
    swatchClass: string;
    gradient: string;
    orb: string;
    chip: string;
}

export const CARD_COLOR_PRESETS: CardColorPreset[] = [
    {
        key: 'amber',
        label: 'Amber',
        swatchClass: 'bg-gradient-to-br from-[#FBBF24] to-[#EA580C]',
        gradient: 'from-[#F59E0B] via-[#EA580C] to-[#C2410C]',
        orb: 'bg-amber-200/30',
        chip: 'from-yellow-100 via-amber-200 to-amber-400',
    },
    {
        key: 'slate',
        label: 'Slate',
        swatchClass: 'bg-gradient-to-br from-[#475569] to-[#0F172A]',
        gradient: 'from-[#1E293B] via-[#0F172A] to-[#020617]',
        orb: 'bg-slate-400/20',
        chip: 'from-amber-200 via-yellow-200 to-amber-400',
    },
    {
        key: 'emerald',
        label: 'Emerald',
        swatchClass: 'bg-gradient-to-br from-[#34D399] to-[#047857]',
        gradient: 'from-[#10B981] via-[#059669] to-[#047857]',
        orb: 'bg-emerald-200/30',
        chip: 'from-amber-200 via-yellow-100 to-amber-300',
    },
    {
        key: 'violet',
        label: 'Violet',
        swatchClass: 'bg-gradient-to-br from-[#A78BFA] to-[#6D28D9]',
        gradient: 'from-[#8B5CF6] via-[#7C3AED] to-[#5B21B6]',
        orb: 'bg-violet-200/30',
        chip: 'from-amber-200 via-yellow-100 to-amber-300',
    },
    {
        key: 'rose',
        label: 'Rose',
        swatchClass: 'bg-gradient-to-br from-[#FB7185] to-[#E11D48]',
        gradient: 'from-[#F43F5E] via-[#E11D48] to-[#BE123C]',
        orb: 'bg-rose-200/30',
        chip: 'from-amber-200 via-yellow-100 to-amber-300',
    },
    {
        key: 'cyan',
        label: 'Cyan',
        swatchClass: 'bg-gradient-to-br from-[#22D3EE] to-[#0E7490]',
        gradient: 'from-[#06B6D4] via-[#0891B2] to-[#0E7490]',
        orb: 'bg-cyan-200/30',
        chip: 'from-amber-200 via-yellow-100 to-amber-300',
    },
    {
        key: 'orange',
        label: 'Orange',
        swatchClass: 'bg-gradient-to-br from-[#FB923C] to-[#C2410C]',
        gradient: 'from-[#F97316] via-[#EA580C] to-[#9A3412]',
        orb: 'bg-orange-200/30',
        chip: 'from-yellow-100 via-amber-200 to-amber-400',
    },
    {
        key: 'pink',
        label: 'Pink',
        swatchClass: 'bg-gradient-to-br from-[#F472B6] to-[#BE185D]',
        gradient: 'from-[#EC4899] via-[#DB2777] to-[#9D174D]',
        orb: 'bg-pink-200/30',
        chip: 'from-amber-200 via-yellow-100 to-amber-300',
    },
    {
        key: 'blue',
        label: 'Blue',
        swatchClass: 'bg-gradient-to-br from-[#60A5FA] to-[#1D4ED8]',
        gradient: 'from-[#3B82F6] via-[#2563EB] to-[#1D4ED8]',
        orb: 'bg-sky-200/30',
        chip: 'from-amber-200 via-yellow-100 to-amber-300',
    },
    {
        key: 'indigo',
        label: 'Deep Blue',
        swatchClass: 'bg-gradient-to-br from-[#2563EB] to-[#1E3A8A]',
        gradient: 'from-[#2563EB] via-[#1D4ED8] to-[#1E3A8A]',
        orb: 'bg-sky-300/25',
        chip: 'from-amber-200 via-yellow-100 to-amber-300',
    },
];

export interface BankCardTheme {
    gradient: string;
    orb: string;
    chip: string;
    label: string;
}

export function getBankCardTheme(
    bankName: string | null | undefined,
    accountName: string | null | undefined,
    accountType: 'bank' | 'petty_cash',
    fallbackIndex = 0,
    cardColor?: string | null,
): BankCardTheme {
    if (cardColor) {
        const preset = CARD_COLOR_PRESETS.find((p) => p.key === cardColor);
        if (preset) {
            return {
                gradient: preset.gradient,
                orb: preset.orb,
                chip: preset.chip,
                label: (bankName || (accountType === 'petty_cash' ? 'KAS KECIL' : 'REKENING BANK')).toUpperCase(),
            };
        }
    }

    const key = `${bankName || ''} ${accountName || ''}`.toLowerCase();

    if (accountType === 'petty_cash') {
        if (fallbackIndex % 2 === 1) {
            return {
                gradient: 'from-[#047857] via-[#059669] to-[#10B981]',
                orb: 'bg-emerald-200/25',
                chip: 'from-amber-200 via-yellow-300 to-amber-400',
                label: 'KAS KECIL',
            };
        }

        return {
            gradient: 'from-[#EA580C] via-[#F97316] to-[#F59E0B]',
            orb: 'bg-amber-200/30',
            chip: 'from-yellow-100 via-amber-200 to-amber-400',
            label: 'KAS KECIL',
        };
    }

    if (key.includes('bca')) {
        return {
            gradient: 'from-[#0066CC] via-[#0B7BE5] to-[#38A3FA]',
            orb: 'bg-sky-200/30',
            chip: 'from-amber-200 via-yellow-100 to-amber-300',
            label: 'BANK BCA',
        };
    }
    if (key.includes('mandiri')) {
        return {
            gradient: 'from-[#0F172A] via-[#1E293B] to-[#090D16]',
            orb: 'bg-amber-400/20',
            chip: 'from-amber-300 via-yellow-200 to-amber-500',
            label: 'BANK MANDIRI',
        };
    }
    if (key.includes('bni')) {
        return {
            gradient: 'from-[#005E6A] via-[#007D8A] to-[#0D9488]',
            orb: 'bg-teal-200/25',
            chip: 'from-orange-200 via-amber-200 to-orange-400',
            label: 'BANK BNI',
        };
    }
    if (key.includes('bri')) {
        return {
            gradient: 'from-[#00529C] via-[#0B66B8] to-[#2563EB]',
            orb: 'bg-blue-200/30',
            chip: 'from-amber-200 via-yellow-100 to-amber-300',
            label: 'BANK BRI',
        };
    }
    if (key.includes('bsi') || key.includes('syariah')) {
        return {
            gradient: 'from-[#008C87] via-[#00A39D] to-[#0D9488]',
            orb: 'bg-emerald-200/25',
            chip: 'from-amber-200 via-yellow-200 to-amber-400',
            label: 'BANK BSI',
        };
    }
    if (key.includes('cimb')) {
        return {
            gradient: 'from-[#7F1D1D] via-[#991B1B] to-[#DC2626]',
            orb: 'bg-rose-200/25',
            chip: 'from-amber-200 via-yellow-100 to-amber-300',
            label: 'CIMB NIAGA',
        };
    }

    const defaultThemes: BankCardTheme[] = [
        {
            gradient: 'from-[#12203B] via-[#1E3A6D] to-[#2B5091]',
            orb: 'bg-sky-300/25',
            chip: 'from-amber-200 via-yellow-100 to-amber-300',
            label: (bankName || 'REKENING BANK').toUpperCase(),
        },
        {
            gradient: 'from-[#312E81] via-[#4338CA] to-[#6366F1]',
            orb: 'bg-indigo-200/25',
            chip: 'from-amber-200 via-yellow-100 to-amber-300',
            label: (bankName || 'REKENING BANK').toUpperCase(),
        },
    ];

    return defaultThemes[fallbackIndex % defaultThemes.length];
}

function formatMaskedAccountNumber(accountNumber: string | null, code: string): string {
    if (!accountNumber) {
        return code;
    }
    const clean = accountNumber.replace(/\s+/g, '');
    if (clean.length <= 4) {
        return clean;
    }
    return `•••• ${clean.slice(-4)}`;
}

interface BankCardWalletProps {
    accounts: BankCardAccount[];
    selectedAccountId: number | null;
    onSelectAccount: (accountId: number | null) => void;
    onAddCard?: () => void;
    onEditCard?: (account: BankCardAccount) => void;
    title?: string;
    showHeader?: boolean;
    showAddCard?: boolean;
    showHint?: boolean;
    emptyMessage?: string;
}

export function BankCardWallet({
    accounts,
    selectedAccountId,
    onSelectAccount,
    onAddCard,
    onEditCard,
    title = 'Kartu & Rekening',
    showHeader = true,
    showAddCard = true,
    showHint = true,
    emptyMessage = 'Belum ada kartu rekening atau kas terdaftar.',
}: BankCardWalletProps) {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
    const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});
    const [eyeTooltipId, setEyeTooltipId] = useState<number | null>(null);

    const toggleReveal = (e: React.MouseEvent, accountId: number) => {
        e.stopPropagation();
        setRevealedIds((prev) => ({
            ...prev,
            [accountId]: !prev[accountId],
        }));
    };

    const handleCardClick = (accountId: number) => {
        onSelectAccount(selectedAccountId === accountId ? null : accountId);
    };

    return (
        <div className="w-full space-y-3">
            {showHeader && (
                <div className="flex items-center justify-between px-1">
                    <p className="text-[11px] font-bold tracking-[0.08em] text-slate-500 uppercase">
                        {title} ({accounts.length})
                    </p>
                    {selectedAccountId !== null && (
                        <button
                            type="button"
                            onClick={() => onSelectAccount(null)}
                            className="text-[11px] font-semibold text-sky-700 hover:underline"
                        >
                            Reset Filter
                        </button>
                    )}
                </div>
            )}

            {accounts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-6 text-center text-xs text-slate-500">
                    {emptyMessage}
                </div>
            ) : (
                <div
                    className="relative flex flex-col pt-1 pb-2"
                    onMouseLeave={() => {
                        setHoveredIndex(null);
                        setEyeTooltipId(null);
                    }}
                >
                    {accounts.map((acc, index) => {
                        const theme = getBankCardTheme(
                            acc.bank_name,
                            acc.name,
                            acc.account_type,
                            index,
                            acc.card_color,
                        );
                        const isHovered = hoveredIndex === index;
                        const isAfterHovered = hoveredIndex !== null && index === hoveredIndex + 1;
                        const isSelected = selectedAccountId === acc.id;
                        const isRevealed = Boolean(revealedIds[acc.id]);

                        return (
                            <div
                                key={acc.id}
                                role="button"
                                tabIndex={0}
                                onMouseEnter={() => setHoveredIndex(index)}
                                onClick={() => handleCardClick(acc.id)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        handleCardClick(acc.id);
                                    }
                                }}
                                style={{
                                    zIndex: isHovered ? 40 : isSelected ? 25 : index + 1,
                                }}
                                className={cn(
                                    'relative h-[158px] w-full cursor-pointer select-none overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-white outline-none',
                                    'transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                                    theme.gradient,
                                    index === 0 ? 'mt-0' : isAfterHovered ? 'mt-3' : '-mt-[106px]',
                                    isHovered
                                        ? '-translate-x-5 -translate-y-1 scale-[1.03] shadow-[0_22px_40px_-14px_rgba(15,23,42,0.52)] ring-2 ring-white/50'
                                        : 'shadow-[0_10px_24px_-12px_rgba(15,23,42,0.45)] ring-1 ring-white/15',
                                    isSelected && !isHovered && 'ring-2 ring-amber-300',
                                )}
                            >
                                {/* Glossy sheen + ambient orb */}
                                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(255,255,255,0.22),transparent_48%)]" />
                                <div
                                    className={cn(
                                        'pointer-events-none absolute -right-8 -bottom-10 h-32 w-32 rounded-full blur-2xl',
                                        theme.orb,
                                    )}
                                />
                                {/* Decorative polka / card pattern */}
                                <div className="pointer-events-none absolute top-4 right-14 grid grid-cols-3 gap-1.5 opacity-20">
                                    {Array.from({ length: 6 }).map((_, dotIdx) => (
                                        <span key={dotIdx} className="h-1 w-1 rounded-full bg-white" />
                                    ))}
                                </div>

                                <div className="relative z-10 flex h-full flex-col justify-between">
                                    {/* Top Row: Bank label + active dot + Eye toggle */}
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5">
                                                <p className="truncate text-[11px] font-extrabold tracking-[0.12em] text-white/95 uppercase">
                                                    {theme.label}
                                                </p>
                                                {isSelected && (
                                                    <span className="shrink-0 rounded-full bg-amber-300 px-1.5 py-0.5 text-[9px] font-bold text-[#0F1D36]">
                                                        Aktif
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="relative flex shrink-0 items-center gap-1.5">
                                            <Wifi className="h-3.5 w-3.5 rotate-90 text-white/60" />
                                            {onEditCard && (
                                                <button
                                                    type="button"
                                                    aria-label="Edit Rekening"
                                                    title="Edit Rekening"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onEditCard(acc);
                                                    }}
                                                    className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition hover:bg-white/30"
                                                >
                                                    <Pencil className="h-3 w-3" />
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                aria-label={isRevealed ? 'Sembunyikan Saldo' : 'Tampilkan Saldo'}
                                                onClick={(e) => toggleReveal(e, acc.id)}
                                                onMouseEnter={() => setEyeTooltipId(acc.id)}
                                                onMouseLeave={() => setEyeTooltipId(null)}
                                                className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition hover:bg-white/30"
                                            >
                                                {isRevealed ? (
                                                    <EyeOff className="h-3.5 w-3.5" />
                                                ) : (
                                                    <Eye className="h-3.5 w-3.5" />
                                                )}
                                            </button>

                                            {eyeTooltipId === acc.id && (
                                                <span className="pointer-events-none absolute right-0 top-7 whitespace-nowrap rounded-md bg-slate-900/90 px-2 py-0.5 text-[10px] font-semibold text-white shadow-md">
                                                    {isRevealed ? 'Sembunyikan Saldo' : 'Tampilkan Saldo'}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Middle Row: Balance (masked by default) */}
                                    <div className="my-auto pt-1">
                                        <div className="flex items-center gap-2">
                                            <span
                                                className={cn(
                                                    'h-5 w-7 shrink-0 rounded-[4px] bg-gradient-to-br opacity-90 shadow-inner',
                                                    theme.chip,
                                                )}
                                            />
                                            <p
                                                className={cn(
                                                    'font-num truncate text-[17px] font-bold tracking-tight transition-all duration-200',
                                                    isRevealed ? 'text-white' : 'tracking-[0.14em] text-white/95',
                                                )}
                                            >
                                                {isRevealed ? formatRp(acc.balance) : 'Rp ••••••••'}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Bottom Row: Account Name + Masked No */}
                                    <div className="flex items-end justify-between gap-2">
                                        <p className="truncate text-[11px] font-medium text-white/85">
                                            {acc.name}
                                        </p>
                                        <p className="font-mono shrink-0 text-[10px] font-semibold tracking-wider text-white/70">
                                            {formatMaskedAccountNumber(acc.account_number, acc.code)}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {showAddCard && onAddCard && (
                <button
                    type="button"
                    onClick={onAddCard}
                    className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white/80 text-xs font-semibold text-slate-600 transition hover:border-[#12203B] hover:bg-white hover:text-[#12203B]"
                >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Kartu
                </button>
            )}

            {showHint && (
                <p className="px-1 text-center text-[10.5px] leading-snug text-slate-400">
                    Arahkan kursor untuk mengintip kartu. Klik kartu untuk memfilter mutasi.
                </p>
            )}
        </div>
    );
}
