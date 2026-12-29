import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import {
    Banknote,
    Check,
    ChevronDown,
    CloudUpload,
    Download,
    ExternalLink,
    FileEdit,
    FileText,
    Image as ImageIcon,
    Maximize2,
    Minus,
    Plus,
    Printer,
    Receipt,
    Send,
    Settings2,
    StickyNote,
    Trash2,
    Users,
    Wallet,
    X,
} from 'lucide-react';
import { ImageLightbox } from '@/Components/ImageLightbox';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';

export interface ProjectPaymentTermRow {
    id: number;
    code?: string;
    invoice_ref?: string;
    name: string;
    percentage: number;
    amount: number;
    paid_amount: number;
    remaining_amount: number;
    status: string;
    payments_count?: number;
    target_date: string | null;
    target_date_formatted: string | null;
    notes: string | null;
    sort_order: number;
}

export interface ProjectClientPaymentLinkedTx {
    id: number;
    ref_no: string;
    transaction_date_formatted: string;
    description: string;
    amount: number;
}

export interface ProjectClientPaymentRow {
    id: number;
    ref_no: string;
    term_id: number;
    term_code?: string;
    term_name: string;
    term_amount?: number;
    term_status?: string;
    account_id?: number;
    account_name: string;
    account_bank_name?: string | null;
    payment_method?: string;
    account_display?: string;
    payment_date: string;
    payment_date_formatted: string;
    payment_date_slash?: string;
    amount: number;
    reference_number: string | null;
    notes: string | null;
    proof_url: string | null;
    invoice_ref?: string;
    contract_value?: number;
    remaining_after_payment?: number;
    linked_transaction?: ProjectClientPaymentLinkedTx | null;
}

export interface PaymentAccountOption {
    id: number;
    code: string;
    name: string;
    account_type?: string;
    bank_name?: string | null;
    balance: number;
}

export interface PaymentProjectOption {
    id: number;
    code: string;
    name: string;
    client_name?: string;
    client_phone?: string | null;
    contract_value?: number;
    client_paid?: number;
    client_receivable?: number;
    terms: ProjectPaymentTermRow[];
}

function RequiredProgressRing({ filled, total }: { filled: number; total: number }) {
    const pct = total > 0 ? Math.min(1, filled / total) : 1;
    const r = 8;
    const circ = 2 * Math.PI * r;
    const dashOffset = circ * (1 - pct);

    return (
        <div className="flex items-center gap-2.5 text-xs text-slate-600">
            <svg width="22" height="22" viewBox="0 0 22 22" className="-rotate-90 shrink-0">
                <circle cx="11" cy="11" r={r} fill="none" stroke="#E2E8F0" strokeWidth="2.5" />
                <circle
                    cx="11"
                    cy="11"
                    r={r}
                    fill="none"
                    stroke={filled === total ? '#10B981' : '#22C55E'}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-300"
                />
            </svg>
            <span>
                <strong className="font-bold text-slate-900">
                    {filled} dari {total}
                </strong>{' '}
                isian wajib terisi
            </span>
        </div>
    );
}

function ProofDropzone({
    label,
    file,
    onSelect,
}: {
    label: string;
    file: File | null;
    onSelect: (file: File | null) => void;
}) {
    const inputRef = useRef<HTMLInputElement | null>(null);
    const [dragging, setDragging] = useState(false);

    const handleFiles = (files: FileList | null) => {
        const chosen = files?.[0] ?? null;
        if (!chosen) {
            return;
        }
        if (chosen.size > 5 * 1024 * 1024) {
            alert('Ukuran file maksimal 5 MB.');
            return;
        }
        onSelect(chosen);
    };

    return (
        <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">{label}</label>
            <div
                onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    handleFiles(e.dataTransfer.files);
                }}
                className={cn(
                    'flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition',
                    dragging
                        ? 'border-blue-400 bg-blue-50/70'
                        : 'border-slate-200 bg-slate-50/60 hover:border-slate-300',
                )}
            >
                <input
                    ref={inputRef}
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.pdf"
                    className="hidden"
                    onChange={(e) => handleFiles(e.target.files)}
                />

                {file ? (
                    <div className="flex w-full max-w-sm items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-left shadow-2xs">
                        <div className="flex min-w-0 items-center gap-2">
                            <FileText className="h-4 w-4 shrink-0 text-emerald-600" />
                            <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-slate-800">{file.name}</p>
                                <p className="text-[10.5px] text-slate-400">
                                    {(file.size / 1024).toFixed(0)} KB
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                onSelect(null);
                                if (inputRef.current) {
                                    inputRef.current.value = '';
                                }
                            }}
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            aria-label="Hapus file terpilih"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>
                ) : (
                    <>
                        <CloudUpload className="h-7 w-7 text-slate-400" />
                        <p className="mt-2 text-xs font-semibold text-slate-700">Tarik file ke sini</p>
                        <p className="mt-0.5 text-[11px] text-slate-400">PNG, JPG, PDF · maks 5 MB</p>
                        <button
                            type="button"
                            onClick={() => inputRef.current?.click()}
                            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                        >
                            <ImageIcon className="h-3.5 w-3.5 text-slate-500" />
                            Pilih File
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}

function formatAccountOptionLabel(acc: PaymentAccountOption): string {
    if (acc.bank_name && !acc.name.toLowerCase().includes(acc.bank_name.toLowerCase())) {
        return `${acc.name} (${acc.bank_name})`;
    }
    return acc.name;
}

function ReadFieldBox({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
    return (
        <div className="min-w-0">
            <p className="mb-1 text-[11px] font-semibold text-slate-500">{label}</p>
            <div
                className={cn(
                    'truncate rounded-xl border border-slate-200/70 bg-slate-100/75 px-3 py-2 text-xs font-semibold text-slate-800',
                    mono && 'font-mono',
                )}
                title={value}
            >
                {value}
            </div>
        </div>
    );
}

interface RecordClientPaymentModalProps {
    open: boolean;
    projectId?: number;
    projectCode?: string;
    projectName?: string;
    todayIso: string;
    terms?: ProjectPaymentTermRow[];
    projectOptions?: PaymentProjectOption[];
    accounts: PaymentAccountOption[];
    initialTerm?: ProjectPaymentTermRow | null;
    onClose: () => void;
}

export function RecordClientPaymentModal({
    open,
    projectId,
    projectCode = '',
    projectName = '',
    todayIso,
    terms = [],
    projectOptions,
    accounts,
    initialTerm,
    onClose,
}: RecordClientPaymentModalProps) {
    const isMultiProject = Array.isArray(projectOptions);
    const [selectedProjectId, setSelectedProjectId] = useState('');
    const [termId, setTermId] = useState('');
    const [amount, setAmount] = useState(0);
    const [paymentDate, setPaymentDate] = useState(todayIso);
    const [accountId, setAccountId] = useState('');
    const [referenceNumber, setReferenceNumber] = useState('');
    const [notes, setNotes] = useState('');
    const [proof, setProof] = useState<File | null>(null);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!open) {
            return;
        }
        setSelectedProjectId(projectId ? String(projectId) : '');
        setTermId(initialTerm ? String(initialTerm.id) : '');
        setAmount(initialTerm && initialTerm.remaining_amount > 0 ? initialTerm.remaining_amount : 0);
        setPaymentDate(todayIso);
        setAccountId('');
        setReferenceNumber('');
        setNotes('');
        setProof(null);
    }, [open, projectId, initialTerm, todayIso]);

    if (!open) {
        return null;
    }

    const activeProject = isMultiProject
        ? projectOptions.find((pr) => String(pr.id) === selectedProjectId) ?? null
        : null;
    const activeProjectId = isMultiProject ? activeProject?.id ?? null : projectId ?? null;
    const activeTerms = isMultiProject ? activeProject?.terms ?? [] : terms;
    const selectedAccount = accounts.find((a) => String(a.id) === accountId) ?? null;

    const filledCount =
        (activeProjectId ? 1 : 0) +
        (termId ? 1 : 0) +
        (amount > 0 ? 1 : 0) +
        (paymentDate ? 1 : 0) +
        (accountId ? 1 : 0);

    const canSubmit = filledCount === 5 && activeProjectId !== null && !submitting;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!canSubmit || activeProjectId === null) {
            return;
        }
        setSubmitting(true);
        router.post(
            route('construction.projects.payments.store', activeProjectId),
            {
                term_id: termId,
                account_id: accountId,
                payment_date: paymentDate,
                amount,
                reference_number: referenceNumber,
                notes,
                proof,
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => onClose(),
                onFinish: () => setSubmitting(false),
            },
        );
    };

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-5"
        >
            <form
                onSubmit={handleSubmit}
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-[92vh] w-full max-w-[680px] flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-[#F4F7FB] shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 bg-[#F4F7FB] px-6 py-4">
                    <div className="flex items-center gap-3.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                            <Users className="h-5 w-5" />
                        </span>
                        <div>
                            <h2 className="text-lg font-bold tracking-tight text-slate-900">
                                {isMultiProject ? 'Catat Pembayaran Klien' : 'Catat Penerimaan Dana'}
                            </h2>
                            <p className="text-xs text-slate-500">
                                {isMultiProject
                                    ? 'Mencatat penerimaan dana dari termin atau piutang proyek secara akurat.'
                                    : `Mencatat pembayaran masuk dari klien untuk proyek: ${projectName}`}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup modal"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-2xs transition hover:border-slate-300 hover:text-slate-900"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
                    {/* Section 1: Informasi Proyek & Tagihan */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[13px] font-bold text-slate-900">
                                <Receipt className="h-4 w-4 text-emerald-600" />
                                Informasi Proyek &amp; Tagihan
                            </div>
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                                2 wajib diisi
                            </span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Proyek <span className="text-rose-500">*</span>
                                </label>
                                {isMultiProject ? (
                                    <div className="relative">
                                        <select
                                            required
                                            value={selectedProjectId}
                                            onChange={(e) => {
                                                setSelectedProjectId(e.target.value);
                                                setTermId('');
                                                setAmount(0);
                                            }}
                                            className="h-9 w-full appearance-none rounded-[8px] border border-slate-200 bg-slate-50/70 pl-3 pr-8 text-xs font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                                        >
                                            <option value="">Pilih Proyek</option>
                                            {projectOptions.map((pr) => (
                                                <option key={pr.id} value={String(pr.id)}>
                                                    {pr.code} - {pr.name}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    </div>
                                ) : (
                                    <input
                                        type="text"
                                        disabled
                                        value={`${projectCode} - ${projectName}`}
                                        className="h-9 w-full truncate rounded-[8px] border border-slate-200 bg-slate-100/80 px-3 text-xs font-medium text-slate-600"
                                    />
                                )}
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Pilih Tagihan / Termin <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <select
                                        required
                                        disabled={isMultiProject && !activeProject}
                                        value={termId}
                                        onChange={(e) => {
                                            const nextId = e.target.value;
                                            setTermId(nextId);
                                            const found = activeTerms.find((t) => String(t.id) === nextId);
                                            if (found && found.remaining_amount > 0 && amount === 0) {
                                                setAmount(found.remaining_amount);
                                            }
                                        }}
                                        className="h-9 w-full appearance-none rounded-[8px] border border-slate-200 bg-slate-50/70 pl-3 pr-8 text-xs font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100/80 disabled:text-slate-400"
                                    >
                                        <option value="">
                                            {isMultiProject && !activeProject
                                                ? 'Pilih proyek dahulu'
                                                : activeTerms.length === 0
                                                  ? 'Belum ada termin pada proyek ini'
                                                  : 'Pilih item yang akan dibayar'}
                                        </option>
                                        {activeTerms.map((t) => (
                                            <option key={t.id} value={t.id}>
                                                Termin: {t.name} ({formatRp(t.amount)})
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Section 2: Detail Penerimaan */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[13px] font-bold text-slate-900">
                                <Users className="h-4 w-4 text-violet-600" />
                                Detail Penerimaan
                            </div>
                            <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-violet-700">
                                2 wajib diisi
                            </span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Nominal Diterima <span className="text-rose-500">*</span>
                                </label>
                                <RupiahInput
                                    min={1}
                                    required
                                    value={amount}
                                    onValueChange={setAmount}
                                    className="h-9 w-full rounded-[8px] border border-slate-200 bg-slate-50/70 px-3 text-xs font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Tanggal Diterima <span className="text-rose-500">*</span>
                                </label>
                                <ConstructionDatePicker
                                    required
                                    value={paymentDate}
                                    onChange={setPaymentDate}
                                    className="h-9 w-full rounded-[8px] border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Rekening Penerimaan (Kas/Bank Tujuan){' '}
                                    <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <select
                                        required
                                        value={accountId}
                                        onChange={(e) => setAccountId(e.target.value)}
                                        className="h-9 w-full appearance-none rounded-[8px] border border-slate-200 bg-slate-50/70 pl-3 pr-8 text-xs font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                                    >
                                        <option value="">Pilih akun bank tujuan...</option>
                                        {accounts.map((acc) => (
                                            <option key={acc.id} value={acc.id}>
                                                {formatAccountOptionLabel(acc)}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                </div>
                                {selectedAccount && (
                                    <div className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                        <Wallet className="h-3 w-3" />
                                        Saldo: {formatRp(selectedAccount.balance)}
                                    </div>
                                )}
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Nomor Referensi (Opsional)
                                </label>
                                <input
                                    type="text"
                                    value={referenceNumber}
                                    onChange={(e) => setReferenceNumber(e.target.value)}
                                    placeholder="Ref. Transfer / No. Cek"
                                    className="h-9 w-full rounded-[8px] border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Section 3: Keterangan */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[13px] font-bold text-slate-900">
                                <StickyNote className="h-4 w-4 text-blue-600" />
                                Keterangan
                            </div>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-500">
                                Opsional
                            </span>
                        </div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Catatan Pembayaran
                        </label>
                        <textarea
                            rows={2}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Keterangan tambahan atau rincian pembayaran..."
                            className="w-full rounded-[8px] border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                        />
                    </div>

                    {/* Section 4: Bukti Transfer */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[13px] font-bold text-slate-900">
                                <ImageIcon className="h-4 w-4 text-indigo-600" />
                                Bukti Transfer
                            </div>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-500">
                                Opsional
                            </span>
                        </div>
                        <ProofDropzone
                            label="Bukti Transfer Klien (Opsional)"
                            file={proof}
                            onSelect={setProof}
                        />
                    </div>
                </div>

                {/* Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 bg-white px-6 py-3.5">
                    <RequiredProgressRing filled={filledCount} total={5} />
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            <X className="h-3.5 w-3.5 text-rose-500" />
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={!canSubmit}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#1D63DC] to-[#0F4CB8] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
                        >
                            <Check className="h-3.5 w-3.5" />
                            {submitting ? 'Menyimpan...' : 'Simpan Pembayaran'}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
}

interface ClientPaymentDetailModalProps {
    payment: ProjectClientPaymentRow | null;
    projectId: number;
    projectName: string;
    clientName: string;
    onClose: () => void;
    onEdit: (payment: ProjectClientPaymentRow) => void;
    onPrintReceipt?: (payment: ProjectClientPaymentRow) => void;
}

export function ClientPaymentDetailModal({
    payment,
    projectId,
    projectName,
    clientName,
    onClose,
    onEdit,
    onPrintReceipt,
}: ClientPaymentDetailModalProps) {
    const [lightboxOpen, setLightboxOpen] = useState(false);

    if (!payment) {
        return null;
    }

    const isPdfProof = Boolean(payment.proof_url && /\.pdf(\?|$)/i.test(payment.proof_url));

    const termStatusLabel =
        payment.term_status === 'paid'
            ? 'Termin Lunas'
            : payment.term_status === 'partial'
              ? 'Termin Partial'
              : 'Termin Belum Lunas';

    const remainingAfter = payment.remaining_after_payment ?? 0;
    const receivableLabel = remainingAfter === 0 ? 'Piutang Lunas' : 'Piutang Partial';

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-5"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-[92vh] w-full max-w-[680px] flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-[#F4F7FB] shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 bg-[#F4F7FB] px-6 py-4">
                    <div className="flex items-center gap-3.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                            <Banknote className="h-5 w-5" />
                        </span>
                        <div>
                            <h2 className="text-lg font-bold tracking-tight text-slate-900">
                                Detail Pembayaran Klien
                            </h2>
                            <p className="text-xs text-slate-500">
                                Rincian penerimaan dana termasuk transaksi keuangan dan cicilan terkait.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup modal detail"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-2xs transition hover:border-slate-300 hover:text-slate-900"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
                    {/* Card 1: Ringkasan Pembayaran */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                        <div className="mb-3 flex items-center gap-2 text-[13px] font-bold text-slate-900">
                            <Receipt className="h-4 w-4 text-emerald-600" />
                            Ringkasan Pembayaran
                        </div>
                        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                    <Users className="h-5 w-5" />
                                </span>
                                <div>
                                    <p className="text-sm font-bold text-slate-900">{clientName}</p>
                                    <p className="text-[11px] text-slate-500">
                                        <span className="font-mono font-semibold text-slate-600">
                                            {payment.ref_no}
                                        </span>{' '}
                                        · Uang masuk dari klien
                                    </p>
                                </div>
                            </div>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                                <span className="font-normal text-emerald-600">Nominal</span>
                                <span className="font-num">+ {formatRp(payment.amount)}</span>
                            </span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <ReadFieldBox label="Tanggal Diterima" value={payment.payment_date_formatted} />
                            <ReadFieldBox
                                label="Metode Pembayaran"
                                value={payment.payment_method || payment.account_name}
                            />
                            <ReadFieldBox
                                label="Akun Bank Tujuan"
                                value={payment.account_display || payment.account_name}
                            />
                        </div>
                    </div>

                    {/* Card 2: Proyek & Keterangan */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                        <div className="mb-3 flex items-center gap-2 text-[13px] font-bold text-slate-900">
                            <StickyNote className="h-4 w-4 text-blue-600" />
                            Proyek &amp; Keterangan
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <ReadFieldBox label="Proyek" value={projectName} />
                            <ReadFieldBox label="Klien" value={clientName} />
                            <ReadFieldBox label="Nomor Referensi" value={payment.reference_number || '-'} />
                        </div>
                        {(payment.notes || payment.proof_url) && (
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                                {payment.notes ? (
                                    <p className="text-xs text-slate-600">
                                        <span className="font-semibold text-slate-700">Catatan:</span>{' '}
                                        {payment.notes}
                                    </p>
                                ) : (
                                    <span />
                                )}
                                {payment.proof_url && (
                                    <a
                                        href={payment.proof_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                                    >
                                        <ExternalLink className="h-3 w-3" />
                                        Lihat Bukti Transfer
                                    </a>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Card 3: Termin Proyek Terkait */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                        <div className="mb-3 flex items-center gap-2 text-[13px] font-bold text-slate-900">
                            <Receipt className="h-4 w-4 text-emerald-600" />
                            Termin Proyek Terkait
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <ReadFieldBox label="ID Termin" value={payment.term_code || `MS-${payment.term_id}`} mono />
                            <ReadFieldBox label="Nama Termin" value={payment.term_name} />
                            <ReadFieldBox
                                label="Nilai Termin"
                                value={formatRp(payment.term_amount ?? payment.amount)}
                            />
                        </div>
                    </div>

                    {/* Card 4: Tagihan / Piutang Terkait */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                        <div className="mb-3 flex items-center gap-2 text-[13px] font-bold text-slate-900">
                            <Receipt className="h-4 w-4 text-teal-600" />
                            Tagihan / Piutang Terkait
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <ReadFieldBox label="ID Tagihan" value={payment.invoice_ref || payment.ref_no} mono />
                            <ReadFieldBox label="Partner" value={clientName} />
                            <ReadFieldBox
                                label="Nilai Tagihan"
                                value={formatRp(payment.contract_value ?? payment.term_amount ?? payment.amount)}
                            />
                            <ReadFieldBox label="Sisa Setelah Pembayaran" value={formatRp(remainingAfter)} />
                        </div>
                    </div>

                    {/* Card 5: Transaksi Keuangan */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
                        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-[13px] font-bold text-slate-900">
                            <Receipt className="h-4 w-4 text-emerald-600" />
                            Transaksi Keuangan
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-2.5">ID</th>
                                        <th className="px-3 py-2.5">Tanggal</th>
                                        <th className="px-3 py-2.5">Keterangan</th>
                                        <th className="px-4 py-2.5 text-right">Nominal</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {payment.linked_transaction ? (
                                        <tr>
                                            <td className="px-4 py-3 font-mono text-[11px] font-bold text-slate-700">
                                                {payment.linked_transaction.ref_no}
                                            </td>
                                            <td className="px-3 py-3 text-slate-600">
                                                {payment.linked_transaction.transaction_date_formatted}
                                            </td>
                                            <td className="max-w-[240px] truncate px-3 py-3 text-slate-600">
                                                {payment.linked_transaction.description}
                                            </td>
                                            <td className="font-num px-4 py-3 text-right font-bold text-emerald-600">
                                                +{formatRp(payment.linked_transaction.amount)}
                                            </td>
                                        </tr>
                                    ) : (
                                        <tr>
                                            <td colSpan={4} className="px-4 py-4 text-center text-slate-400">
                                                Belum ada transaksi keuangan tertaut.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    {/* Card 6: Bukti Transfer */}
                    {payment.proof_url && (
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                            <div className="mb-3 flex items-center gap-2 text-[13px] font-bold text-slate-900">
                                <ImageIcon className="h-4 w-4 text-blue-600" />
                                Bukti Transfer
                            </div>
                            {isPdfProof ? (
                                <a
                                    href={payment.proof_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/40 hover:text-blue-700"
                                >
                                    <FileText className="h-5 w-5 text-rose-500" />
                                    <div>
                                        <p>Dokumen Bukti Transfer (PDF)</p>
                                        <p className="text-[10.5px] font-normal text-slate-400">
                                            Klik untuk membuka di tab baru
                                        </p>
                                    </div>
                                    <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                                </a>
                            ) : (
                                <div className="inline-block">
                                    <button
                                        type="button"
                                        onClick={() => setLightboxOpen(true)}
                                        className="group relative block overflow-hidden rounded-xl border border-slate-200 bg-slate-50 transition hover:border-blue-400 hover:shadow-md"
                                    >
                                        <img
                                            src={payment.proof_url}
                                            alt="Bukti transfer"
                                            className="h-28 w-28 object-cover transition group-hover:scale-105"
                                        />
                                    </button>
                                    <p className="mt-1.5 text-[11px] text-slate-500">Bukti transfer</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 bg-white px-6 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span
                            className={cn(
                                'rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold',
                                payment.term_status === 'paid'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : 'border-slate-200 bg-slate-100 text-slate-600',
                            )}
                        >
                            {termStatusLabel}
                        </span>
                        <span
                            className={cn(
                                'rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold',
                                remainingAfter === 0
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : 'border-slate-200 bg-slate-100 text-slate-600',
                            )}
                        >
                            {receivableLabel}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="inline-flex h-9 items-center rounded-[8px] border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            Tutup
                        </button>
                        {onPrintReceipt ? (
                            <button
                                type="button"
                                onClick={() => onPrintReceipt(payment)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                                <Printer className="h-3.5 w-3.5" />
                                Cetak Kwitansi
                            </button>
                        ) : (
                            <a
                                href={route('construction.projects.payments.receipt', [projectId, payment.id])}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                                <Printer className="h-3.5 w-3.5" />
                                Cetak Kwitansi
                            </a>
                        )}
                        <button
                            type="button"
                            onClick={() => onEdit(payment)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#1D63DC] to-[#0F4CB8] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                        >
                            <FileEdit className="h-3.5 w-3.5" />
                            Edit Pembayaran
                        </button>
                    </div>
                </div>
            </div>

            {lightboxOpen && payment.proof_url && !isPdfProof && (
                <ImageLightbox
                    images={[{ url: payment.proof_url, name: `Bukti Transfer — ${payment.ref_no}` }]}
                    onClose={() => setLightboxOpen(false)}
                />
            )}
        </div>
    );
}

interface EditClientPaymentModalProps {
    payment: ProjectClientPaymentRow | null;
    projectId: number;
    projectCode: string;
    projectName: string;
    terms: ProjectPaymentTermRow[];
    accounts: PaymentAccountOption[];
    onClose: () => void;
}

export function EditClientPaymentModal({
    payment,
    projectId,
    projectCode,
    projectName,
    terms,
    accounts,
    onClose,
}: EditClientPaymentModalProps) {
    const [termId, setTermId] = useState('');
    const [amount, setAmount] = useState(0);
    const [paymentDate, setPaymentDate] = useState('');
    const [accountId, setAccountId] = useState('');
    const [referenceNumber, setReferenceNumber] = useState('');
    const [notes, setNotes] = useState('');
    const [proof, setProof] = useState<File | null>(null);
    const [removeProof, setRemoveProof] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!payment) {
            return;
        }
        setTermId(String(payment.term_id));
        setAmount(payment.amount);
        setPaymentDate(payment.payment_date);
        setAccountId(payment.account_id ? String(payment.account_id) : accounts[0]?.id ? String(accounts[0].id) : '');
        setReferenceNumber(payment.reference_number ?? '');
        setNotes(payment.notes ?? '');
        setProof(null);
        setRemoveProof(false);
    }, [payment, accounts]);

    if (!payment) {
        return null;
    }

    const selectedAccount = accounts.find((a) => String(a.id) === accountId) ?? null;

    const filledCount =
        1 +
        (termId ? 1 : 0) +
        (amount > 0 ? 1 : 0) +
        (paymentDate ? 1 : 0) +
        (accountId ? 1 : 0);

    const canSubmit = filledCount === 5 && !submitting;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!canSubmit) {
            return;
        }
        setSubmitting(true);
        router.post(
            route('construction.projects.payments.update', [projectId, payment.id]),
            {
                _method: 'put',
                term_id: termId,
                account_id: accountId,
                payment_date: paymentDate,
                amount,
                reference_number: referenceNumber,
                notes,
                remove_proof: removeProof ? 1 : 0,
                ...(proof ? { proof } : {}),
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => onClose(),
                onFinish: () => setSubmitting(false),
            },
        );
    };

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-5"
        >
            <form
                onSubmit={handleSubmit}
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-[92vh] w-full max-w-[680px] flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-[#F4F7FB] shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 bg-[#F4F7FB] px-6 py-4">
                    <div className="flex items-center gap-3.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                            <Users className="h-5 w-5" />
                        </span>
                        <div>
                            <h2 className="text-lg font-bold tracking-tight text-slate-900">
                                Edit Pembayaran Klien
                            </h2>
                            <p className="text-xs text-slate-500">
                                Ubah data pembayaran. Sistem akan otomatis rollback efek lama lalu menerapkan yang baru.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup modal edit"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-2xs transition hover:border-slate-300 hover:text-slate-900"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
                    {/* Section 1: Informasi Proyek & Tagihan */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[13px] font-bold text-slate-900">
                                <Receipt className="h-4 w-4 text-emerald-600" />
                                Informasi Proyek &amp; Tagihan
                            </div>
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                                2 wajib diisi
                            </span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Proyek <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    disabled
                                    value={`${projectCode} - ${projectName}`}
                                    className="h-9 w-full truncate rounded-xl border border-slate-200 bg-slate-100/80 px-3 text-xs font-medium text-slate-600"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Pilih Tagihan / Termin <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <select
                                        required
                                        value={termId}
                                        onChange={(e) => setTermId(e.target.value)}
                                        className="h-9 w-full appearance-none rounded-[8px] border border-slate-200 bg-white pl-3 pr-8 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
                                    >
                                        {terms.map((t) => (
                                            <option key={t.id} value={t.id}>
                                                Termin: {t.name} ({formatRp(t.amount)})
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Section 2: Detail Penerimaan */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[13px] font-bold text-slate-900">
                                <Users className="h-4 w-4 text-violet-600" />
                                Detail Penerimaan
                            </div>
                            <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-violet-700">
                                2 wajib diisi
                            </span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Nominal Diterima <span className="text-rose-500">*</span>
                                </label>
                                <RupiahInput
                                    min={1}
                                    required
                                    value={amount}
                                    onValueChange={setAmount}
                                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Tanggal Diterima <span className="text-rose-500">*</span>
                                </label>
                                <ConstructionDatePicker
                                    required
                                    value={paymentDate}
                                    onChange={setPaymentDate}
                                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Rekening Penerimaan (Kas/Bank Tujuan){' '}
                                    <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <select
                                        required
                                        value={accountId}
                                        onChange={(e) => setAccountId(e.target.value)}
                                        className="h-9 w-full appearance-none rounded-[8px] border border-slate-200 bg-slate-50/70 pl-3 pr-8 text-xs font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                                    >
                                        {accounts.map((acc) => (
                                            <option key={acc.id} value={acc.id}>
                                                {formatAccountOptionLabel(acc)}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                </div>
                                {selectedAccount && (
                                    <div className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                        <Wallet className="h-3 w-3" />
                                        Saldo: {formatRp(selectedAccount.balance)}
                                    </div>
                                )}
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Nomor Referensi (Opsional)
                                </label>
                                <input
                                    type="text"
                                    value={referenceNumber}
                                    onChange={(e) => setReferenceNumber(e.target.value)}
                                    placeholder="Ref. Transfer / No. Cek"
                                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Section 3: Keterangan */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[13px] font-bold text-slate-900">
                                <StickyNote className="h-4 w-4 text-blue-600" />
                                Keterangan
                            </div>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-500">
                                Opsional
                            </span>
                        </div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Catatan Pembayaran
                        </label>
                        <textarea
                            rows={2}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Keterangan tambahan atau rincian pembayaran..."
                            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                        />
                    </div>

                    {/* Section 4: Bukti Transfer */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[13px] font-bold text-slate-900">
                                <ImageIcon className="h-4 w-4 text-indigo-600" />
                                Bukti Transfer
                            </div>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-500">
                                Opsional
                            </span>
                        </div>

                        {payment.proof_url && !removeProof && (
                            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                                <a
                                    href={payment.proof_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
                                >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    Lihat bukti transfer yang sudah diunggah
                                </a>
                                <button
                                    type="button"
                                    onClick={() => setRemoveProof(true)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                >
                                    <Trash2 className="h-3 w-3" />
                                    Hapus
                                </button>
                            </div>
                        )}

                        {removeProof && payment.proof_url && (
                            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-800">
                                <span>Bukti transfer lama akan dihapus saat disimpan.</span>
                                <button
                                    type="button"
                                    onClick={() => setRemoveProof(false)}
                                    className="font-semibold underline"
                                >
                                    Batalkan
                                </button>
                            </div>
                        )}

                        <ProofDropzone
                            label={
                                payment.proof_url && !removeProof
                                    ? 'Unggah Bukti Baru (akan mengganti yang lama)'
                                    : 'Bukti Transfer Klien (Opsional)'
                            }
                            file={proof}
                            onSelect={setProof}
                        />
                    </div>
                </div>

                {/* Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 bg-white px-6 py-3.5">
                    <RequiredProgressRing filled={filledCount} total={5} />
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            <X className="h-3.5 w-3.5 text-rose-500" />
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={!canSubmit}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#1D63DC] to-[#0F4CB8] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
                        >
                            <Check className="h-3.5 w-3.5" />
                            {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
}

interface ReceiptExportModalProps {
    payment: ProjectClientPaymentRow | null;
    projectId: number;
    projectName: string;
    clientName: string;
    clientPhone?: string | null;
    onClose: () => void;
}

export function ReceiptExportModal({
    payment,
    projectId,
    projectName,
    clientName,
    clientPhone,
    onClose,
}: ReceiptExportModalProps) {
    const [signedBy, setSignedBy] = useState<'rim' | 'none'>('rim');
    const [paper, setPaper] = useState<'a4' | 'letter' | 'legal'>('a4');
    const [fileName, setFileName] = useState('');
    const [zoom, setZoom] = useState(100);

    useEffect(() => {
        if (!payment) {
            return;
        }
        setSignedBy('rim');
        setPaper('a4');
        setFileName(`Kwitansi-${payment.ref_no}`);
        setZoom(100);
    }, [payment]);

    if (!payment) {
        return null;
    }

    const baseUrl = route('construction.projects.payments.receipt', [projectId, payment.id]);
    const safeFileName = (fileName.trim() || `Kwitansi-${payment.ref_no}`).replace(/\.pdf$/i, '');

    const previewParams = new URLSearchParams({
        preview: '1',
        signed_by: signedBy,
        paper,
        filename: safeFileName,
    });
    const downloadParams = new URLSearchParams({
        signed_by: signedBy,
        paper,
        filename: safeFileName,
    });

    const previewUrl = `${baseUrl}?${previewParams.toString()}#toolbar=0&navpanes=0`;
    const downloadUrl = `${baseUrl}?${downloadParams.toString()}`;

    const handleSendWhatsApp = () => {
        const digitsRaw = (clientPhone || '').replace(/\D+/g, '');
        const waDigits = digitsRaw.startsWith('0')
            ? `62${digitsRaw.slice(1)}`
            : digitsRaw;
        const message = [
            `Halo ${clientName},`,
            '',
            `Berikut konfirmasi Kwitansi Pembayaran Proyek *${projectName}*:`,
            `• No. Kwitansi: *${payment.ref_no}*`,
            `• Termin: ${payment.term_name}`,
            `• Tanggal: ${payment.payment_date_formatted}`,
            `• Nominal: *${formatRp(payment.amount)}*`,
            '',
            'File PDF kwitansi terlampir. Terima kasih atas kepercayaannya kepada RIM Projects.',
        ].join('\n');

        const url = waDigits
            ? `https://wa.me/${waDigits}?text=${encodeURIComponent(message)}`
            : `https://wa.me/?text=${encodeURIComponent(message)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    };

    const paperLabel = paper === 'a4' ? 'A4' : paper === 'letter' ? 'Letter' : 'Legal';

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-5"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="flex h-[90vh] max-h-[820px] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-[#F4F7FB] shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 bg-[#F4F7FB] px-6 py-4">
                    <div className="flex items-center gap-3.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                            <Download className="h-5 w-5" />
                        </span>
                        <div>
                            <h2 className="text-lg font-bold tracking-tight text-slate-900">
                                Ekspor: Kwitansi
                            </h2>
                            <p className="text-xs text-slate-500">
                                Kirim ke {clientName}
                                {clientPhone ? ` · ${clientPhone}` : ''}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup modal ekspor kwitansi"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-2xs transition hover:border-slate-300 hover:text-slate-900"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Body */}
                <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_280px]">
                    {/* Left: Live PDF Preview */}
                    <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
                        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-[13px] font-bold text-slate-900">
                            <FileText className="h-4 w-4 text-blue-600" />
                            Pratinjau
                        </div>
                        <div className="relative min-h-0 flex-1 overflow-auto bg-slate-100/80 p-4">
                            <div
                                style={{
                                    width: `${zoom}%`,
                                    minWidth: '100%',
                                    height: `${Math.max(100, zoom)}%`,
                                }}
                                className="mx-auto overflow-hidden rounded-xl border border-slate-200 bg-white shadow-md transition-all duration-150"
                            >
                                <iframe
                                    key={previewUrl}
                                    src={previewUrl}
                                    title={`Pratinjau ${safeFileName}`}
                                    className="h-full min-h-[520px] w-full border-0"
                                />
                            </div>

                            {/* Floating Zoom Control */}
                            <div className="sticky bottom-2 mx-auto mt-3 flex w-fit items-center gap-1 rounded-full border border-slate-200 bg-white/95 px-2 py-1 shadow-lg backdrop-blur-xs">
                                <button
                                    type="button"
                                    onClick={() => setZoom((z) => Math.max(60, z - 15))}
                                    aria-label="Perkecil pratinjau"
                                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
                                >
                                    <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="font-num min-w-[44px] text-center text-xs font-bold text-slate-700">
                                    {zoom}%
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setZoom((z) => Math.min(140, z + 15))}
                                    aria-label="Perbesar pratinjau"
                                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setZoom(100)}
                                    aria-label="Reset zoom"
                                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                >
                                    <Maximize2 className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Right: Settings Panel */}
                    <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
                        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-[13px] font-bold text-slate-900">
                            <Settings2 className="h-4 w-4 text-violet-600" />
                            Pengaturan
                        </div>
                        <div className="space-y-4 p-4">
                            <div>
                                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                    Ditandatangani oleh
                                </label>
                                <div className="relative">
                                    <select
                                        value={signedBy}
                                        onChange={(e) => setSignedBy(e.target.value as 'rim' | 'none')}
                                        className="h-9 w-full appearance-none rounded-[8px] border border-slate-200 bg-slate-50/70 pl-3 pr-8 text-xs font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                                    >
                                        <option value="rim">Rahman Hakim (TTD &amp; Cap RIM)</option>
                                        <option value="none">Tanpa tanda tangan</option>
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                    Ukuran Kertas
                                </label>
                                <div className="relative">
                                    <select
                                        value={paper}
                                        onChange={(e) => setPaper(e.target.value as 'a4' | 'letter' | 'legal')}
                                        className="h-9 w-full appearance-none rounded-[8px] border border-slate-200 bg-slate-50/70 pl-3 pr-8 text-xs font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                                    >
                                        <option value="a4">A4</option>
                                        <option value="letter">Letter</option>
                                        <option value="legal">Legal / F4</option>
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                    Nama File
                                </label>
                                <div className="flex overflow-hidden rounded-[8px] border border-slate-200 bg-slate-50/70 focus-within:border-blue-500 focus-within:bg-white">
                                    <input
                                        type="text"
                                        value={fileName}
                                        onChange={(e) => setFileName(e.target.value)}
                                        placeholder={`Kwitansi-${payment.ref_no}`}
                                        className="h-9 min-w-0 flex-1 bg-transparent px-3 text-xs font-medium text-slate-800 outline-none"
                                    />
                                    <span className="flex items-center border-l border-slate-200 bg-slate-100/80 px-2.5 text-[11px] font-semibold text-slate-500">
                                        .pdf
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 bg-white px-6 py-3.5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">
                            <FileText className="h-3 w-3 text-rose-500" />
                            PDF
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">
                            1 halaman
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">
                            {paperLabel} · tegak
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            <X className="h-3.5 w-3.5 text-rose-500" />
                            Batal
                        </button>
                        <a
                            href={downloadUrl}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            <Download className="h-3.5 w-3.5 text-slate-500" />
                            Unduh
                        </a>
                        <button
                            type="button"
                            onClick={handleSendWhatsApp}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#1D63DC] to-[#0F4CB8] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                        >
                            <Send className="h-3.5 w-3.5" />
                            Kirim ke WA
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
