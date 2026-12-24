import * as React from 'react';
import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import axios from 'axios';
import {
    ArrowRight,
    Bot,
    Loader2,
    Send,
    Sparkles,
    User,
} from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatCompactRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface AiResponsePayload {
    intent: string;
    answer: string;
    kpis: Array<{ label: string; value: string }>;
    rows: Array<{
        title: string;
        subtitle: string;
        value: string;
        badge: string;
        tone: 'danger' | 'warning' | 'success' | 'info';
        href: string;
    }>;
    links: Array<{ label: string; href: string }>;
    generated_at: string;
}

interface ChatMessage {
    id: number;
    role: 'user' | 'assistant';
    text: string;
    payload?: AiResponsePayload;
}

interface Props extends PageProps {
    quickStats: {
        active_projects: number;
        total_cash: number;
        unpaid_payables: number;
        client_receivable: number;
        open_advances: number;
        active_rentals: number;
    };
    suggestedPrompts: string[];
}

const TONE_CLASSES: Record<'danger' | 'warning' | 'success' | 'info', string> = {
    danger: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
    warning: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    success: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    info: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
};

export default function ConstructionAiIndex({ quickStats, suggestedPrompts }: Props) {
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            id: 1,
            role: 'assistant',
            text: 'Halo! Saya RIM AI — asisten operasional konstruksi berbasis data real-time workspace Anda. Pilih salah satu perintah cepat di bawah atau ketik pertanyaan Anda.',
        },
    ]);

    const sendQuery = async (queryText: string) => {
        const trimmed = queryText.trim();
        if (!trimmed || loading) {
            return;
        }

        const userMsgId = Date.now();
        setMessages((prev) => [...prev, { id: userMsgId, role: 'user', text: trimmed }]);
        setInput('');
        setLoading(true);

        try {
            const { data } = await axios.post<AiResponsePayload>(route('construction.ai.query'), {
                query: trimmed,
            });
            setMessages((prev) => [
                ...prev,
                {
                    id: userMsgId + 1,
                    role: 'assistant',
                    text: data.answer,
                    payload: data,
                },
            ]);
        } catch {
            setMessages((prev) => [
                ...prev,
                {
                    id: userMsgId + 1,
                    role: 'assistant',
                    text: 'Maaf, terjadi kendala saat membaca data real-time. Silakan coba lagi.',
                },
            ]);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        void sendQuery(input);
    };

    return (
        <ConstructionShell activeNav="ai">
            <Head title="RIM AI — RIM Konstruksi" />

            <div className="mx-auto max-w-5xl space-y-5">
                {/* Header */}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-800 ring-1 ring-amber-200">
                            <Sparkles className="h-3 w-3" />
                            Asisten Data Real-Time
                        </div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900">RIM AI</h1>
                        <p className="text-xs text-slate-500">
                            Tanyakan posisi kas, hutang jatuh tempo, margin proyek, belanja material, kasbon, alat, atau SPK subkontraktor secara instan.
                        </p>
                    </div>
                </div>

                {/* Live Context Strip */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
                        <p className="text-[10.5px] font-semibold text-slate-500">Proyek Aktif</p>
                        <p className="font-num text-base font-bold text-slate-900">{quickStats.active_projects}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
                        <p className="text-[10.5px] font-semibold text-slate-500">Saldo Kas &amp; Bank</p>
                        <p className="font-num text-base font-bold text-emerald-700">
                            {formatCompactRp(quickStats.total_cash)}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
                        <p className="text-[10.5px] font-semibold text-slate-500">Hutang Berjalan</p>
                        <p className="font-num text-base font-bold text-rose-700">
                            {formatCompactRp(quickStats.unpaid_payables)}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
                        <p className="text-[10.5px] font-semibold text-slate-500">Piutang Klien</p>
                        <p className="font-num text-base font-bold text-sky-700">
                            {formatCompactRp(quickStats.client_receivable)}
                        </p>
                    </div>
                </div>

                {/* Quick Command Chips */}
                <div className="flex flex-wrap gap-2">
                    {suggestedPrompts.map((prompt) => (
                        <button
                            key={prompt}
                            type="button"
                            disabled={loading}
                            onClick={() => void sendQuery(prompt)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-[#12203B] hover:bg-[#12203B] hover:text-white disabled:opacity-50"
                        >
                            <Sparkles className="h-3 w-3 text-amber-500" />
                            {prompt}
                        </button>
                    ))}
                </div>

                {/* Conversation Feed */}
                <div className="flex flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="max-h-[520px] min-h-[340px] space-y-4 overflow-y-auto p-5">
                        {messages.map((msg) => (
                            <div
                                key={msg.id}
                                className={cn(
                                    'flex items-start gap-3',
                                    msg.role === 'user' ? 'justify-end' : 'justify-start',
                                )}
                            >
                                {msg.role === 'assistant' && (
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#12203B] text-amber-300 shadow-sm">
                                        <Bot className="h-4 w-4" />
                                    </div>
                                )}

                                <div
                                    className={cn(
                                        'max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-2xs',
                                        msg.role === 'user'
                                            ? 'bg-[#12203B] text-white'
                                            : 'border border-slate-200/80 bg-slate-50/70 text-slate-800',
                                    )}
                                >
                                    <p>{msg.text}</p>

                                    {msg.payload && (
                                        <div className="mt-3 space-y-3">
                                            {msg.payload.kpis.length > 0 && (
                                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                                    {msg.payload.kpis.map((k) => (
                                                        <div
                                                            key={k.label}
                                                            className="rounded-xl border border-slate-200/80 bg-white px-3 py-2"
                                                        >
                                                            <p className="text-[10px] font-semibold text-slate-500">
                                                                {k.label}
                                                            </p>
                                                            <p className="font-num text-xs font-bold text-slate-900">
                                                                {k.value}
                                                            </p>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            {msg.payload.rows.length > 0 && (
                                                <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
                                                    {msg.payload.rows.map((row, idx) => (
                                                        <Link
                                                            key={`${row.title}-${idx}`}
                                                            href={row.href}
                                                            className="flex items-center justify-between gap-3 px-3 py-2.5 transition hover:bg-slate-50"
                                                        >
                                                            <div className="min-w-0">
                                                                <p className="truncate text-xs font-semibold text-slate-900">
                                                                    {row.title}
                                                                </p>
                                                                <p className="truncate text-[10.5px] text-slate-500">
                                                                    {row.subtitle}
                                                                </p>
                                                            </div>
                                                            <div className="flex shrink-0 items-center gap-2">
                                                                <span
                                                                    className={cn(
                                                                        'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                                                        TONE_CLASSES[row.tone],
                                                                    )}
                                                                >
                                                                    {row.badge}
                                                                </span>
                                                                <span className="font-num text-xs font-bold text-slate-900">
                                                                    {row.value}
                                                                </span>
                                                            </div>
                                                        </Link>
                                                    ))}
                                                </div>
                                            )}

                                            {msg.payload.links.length > 0 && (
                                                <div className="flex flex-wrap gap-2 pt-0.5">
                                                    {msg.payload.links.map((l) => (
                                                        <Link
                                                            key={l.label}
                                                            href={l.href}
                                                            className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#12203B] ring-1 ring-slate-200 transition hover:bg-[#12203B] hover:text-white"
                                                        >
                                                            {l.label}
                                                            <ArrowRight className="h-3 w-3" />
                                                        </Link>
                                                    ))}
                                                </div>
                                            )}
                                            <p className="text-[10px] text-slate-400">
                                                Diambil langsung dari database · {msg.payload.generated_at}
                                            </p>
                                        </div>
                                    )}
                                </div>

                                {msg.role === 'user' && (
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                                        <User className="h-4 w-4" />
                                    </div>
                                )}
                            </div>
                        ))}

                        {loading && (
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                                <Loader2 className="h-4 w-4 animate-spin text-[#12203B]" />
                                Menganalisis data proyek, kas, dan hutang...
                            </div>
                        )}
                    </div>

                    {/* Input Form */}
                    <form
                        onSubmit={handleSubmit}
                        className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/70 p-3"
                    >
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Contoh: cek hutang jatuh tempo, saldo kas, margin terendah..."
                            className="h-10 flex-1 rounded-full border border-slate-200 bg-white px-4 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#12203B] focus:ring-2 focus:ring-[#12203B]/15"
                        />
                        <button
                            type="submit"
                            disabled={loading || !input.trim()}
                            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#12203B] px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1B3158] disabled:opacity-50"
                        >
                            <Send className="h-3.5 w-3.5" />
                            Tanya
                        </button>
                    </form>
                </div>
            </div>
        </ConstructionShell>
    );
}
