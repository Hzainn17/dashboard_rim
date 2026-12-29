import * as React from 'react';
import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowLeftRight,
    ArrowRight,
    Banknote,
    Boxes,
    CheckCircle2,
    ChevronDown,
    ClipboardCheck,
    CreditCard,
    FileSpreadsheet,
    Handshake,
    Info,
    Plus,
    ShoppingCart,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface TermDraft {
    name: string;
    percentage: number;
    amount: number;
    target_date: string;
}

interface ProjectOption {
    id: number;
    code: string;
    name: string;
    client_name: string;
    status: string;
    estimated_budget: number;
    retention_percent: number;
    terms: TermDraft[];
}

interface AccountOption {
    id: number;
    code: string;
    name: string;
    account_type: string;
    balance: number;
}

interface MigrationSummary {
    project_id: number;
    project_name: string;
    accounts_created: number;
    suppliers_created: number;
    workers_created: number;
    materials_upserted: number;
    terms_synced: number;
    payments_imported: number;
    payments_skipped: number;
    purchases_imported: number;
    purchases_skipped: number;
    attendances_saved: number;
    payrolls_imported: number;
    payrolls_skipped: number;
    subcontracts_imported: number;
    subcontracts_skipped: number;
    warnings: string[];
}

interface Props extends PageProps {
    projects: ProjectOption[];
    accounts: AccountOption[];
    migrationSummary: MigrationSummary | null;
}

type FileFieldKey =
    | 'pembayaran_csv'
    | 'pembelian_csv'
    | 'absensi_csv'
    | 'payroll_csv'
    | 'subkontraktor_csv'
    | 'material_csv';

const CSV_SLOTS: Array<{
    key: FileFieldKey;
    label: string;
    filename: string;
    description: string;
    icon: typeof CreditCard;
    iconBg: string;
}> = [
    {
        key: 'pembayaran_csv',
        label: 'Pembayaran Klien',
        filename: 'pembayaran-proyek.csv',
        description: 'Tanggal, Klien, Milestone, Jumlah, Metode (Bank BCA, dll.)',
        icon: CreditCard,
        iconBg: 'bg-emerald-500 text-white',
    },
    {
        key: 'pembelian_csv',
        label: 'Pembelian Material',
        filename: 'pembelian-proyek.csv',
        description: 'Tanggal, Supplier, Subtotal, Diskon, Total, Status, Metode',
        icon: ShoppingCart,
        iconBg: 'bg-amber-500 text-white',
    },
    {
        key: 'absensi_csv',
        label: 'Absensi Pekerja',
        filename: 'absensi-proyek.csv',
        description: 'Tanggal, Pekerja, Jabatan, Status, Masuk, Keluar, Gaji Hari Ini',
        icon: ClipboardCheck,
        iconBg: 'bg-sky-500 text-white',
    },
    {
        key: 'payroll_csv',
        label: 'Payroll / Upah',
        filename: 'payroll-proyek.csv',
        description: 'Periode Akhir, Pekerja, PTKP, Tipe, Gaji Bruto, Pot. Kasbon, Dibayar',
        icon: Banknote,
        iconBg: 'bg-teal-600 text-white',
    },
    {
        key: 'subkontraktor_csv',
        label: 'Subkontraktor (SPK)',
        filename: 'subkontraktor-proyek.csv',
        description: 'Subkontraktor, Lingkup, Nilai Kontrak, Terbayar, Sisa Hutang',
        icon: Handshake,
        iconBg: 'bg-violet-600 text-white',
    },
    {
        key: 'material_csv',
        label: 'Material Proyek (Opsional)',
        filename: 'material-proyek.csv',
        description: 'Memperkaya katalog master material agar auto-complete POS siap pakai',
        icon: Boxes,
        iconBg: 'bg-indigo-600 text-white',
    },
];

export default function ConstructionOfficeMigration({
    projects,
    accounts,
    migrationSummary,
}: Props) {
    const initialProject = projects.find((p) => p.status === 'ongoing') ?? projects[0] ?? null;

    const [projectId, setProjectId] = useState<string>(initialProject ? String(initialProject.id) : '');
    const [defaultAccountId, setDefaultAccountId] = useState<string>(accounts[0]?.id ? String(accounts[0].id) : '');
    const [updateContract, setUpdateContract] = useState(false);
    const [estimatedBudget, setEstimatedBudget] = useState<number>(initialProject?.estimated_budget ?? 0);
    const [retentionPercent, setRetentionPercent] = useState<number>(initialProject?.retention_percent ?? 0);
    const [terms, setTerms] = useState<TermDraft[]>(initialProject?.terms ?? []);
    const [files, setFiles] = useState<Partial<Record<FileFieldKey, File | null>>>({});
    const [submitting, setSubmitting] = useState(false);
    const [localError, setLocalError] = useState<string | null>(null);

    const handleSelectProject = (idStr: string) => {
        setProjectId(idStr);
        const found = projects.find((p) => String(p.id) === idStr);
        if (found) {
            setEstimatedBudget(found.estimated_budget);
            setRetentionPercent(found.retention_percent);
            setTerms(found.terms);
        }
    };

    const selectedFileCount = Object.values(files).filter(Boolean).length;

    const handleFilePick = (key: FileFieldKey, file: File | null) => {
        setLocalError(null);
        setFiles((prev) => ({ ...prev, [key]: file }));
    };

    const handleReset = () => {
        setFiles({});
        setLocalError(null);
        setUpdateContract(false);
    };

    const addTerm = () => {
        setTerms((prev) => [
            ...prev,
            { name: `Termin ${prev.length + 1}`, percentage: 0, amount: 0, target_date: '' },
        ]);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!projectId) {
            setLocalError('Pilih proyek tujuan terlebih dahulu.');
            return;
        }
        if (selectedFileCount === 0 && !updateContract) {
            setLocalError('Unggah minimal 1 file CSV Holsite atau aktifkan pembaruan Nilai Kontrak.');
            return;
        }
        setLocalError(null);
        setSubmitting(true);

        const formData = new FormData();
        formData.append('project_id', projectId);
        if (defaultAccountId) {
            formData.append('default_account_id', defaultAccountId);
        }
        if (updateContract) {
            formData.append('estimated_budget', String(estimatedBudget || 0));
            formData.append('retention_percent', String(retentionPercent || 0));
            terms.forEach((t, idx) => {
                if (!t.name.trim() || t.amount <= 0) {
                    return;
                }
                formData.append(`terms[${idx}][name]`, t.name.trim());
                formData.append(`terms[${idx}][percentage]`, String(t.percentage || 0));
                formData.append(`terms[${idx}][amount]`, String(t.amount || 0));
                if (t.target_date) {
                    formData.append(`terms[${idx}][target_date]`, t.target_date);
                }
            });
        }

        (Object.keys(files) as FileFieldKey[]).forEach((key) => {
            const f = files[key];
            if (f) {
                formData.append(key, f);
            }
        });

        router.post(route('construction.office.migration.store'), formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setFiles({});
                setUpdateContract(false);
            },
            onFinish: () => setSubmitting(false),
        });
    };

    return (
        <ConstructionShell activeNav="office">
            <Head title="Migrasi Data Holsite — RIM Konstruksi" />

            <div className="space-y-6">
                {/* Holsite Clean Top Header */}
                <div className="flex items-start gap-3">
                    <Link
                        href={route('construction.office.index')}
                        aria-label="Kembali ke Perusahaan / Kantor"
                        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                            Migrasi Data Holsite
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                            Impor otomatis data proyek berjalan dari file CSV ekspor Holsite (idempoten &amp; aman diulang).
                        </p>
                    </div>
                </div>

                {/* Result Summary Banner */}
                {migrationSummary && (
                    <div className="rounded-2xl border border-emerald-200 bg-gradient-to-b from-emerald-50/90 to-white p-5 shadow-xs">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-start gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-xs">
                                    <CheckCircle2 className="h-5 w-5" />
                                </span>
                                <div>
                                    <h2 className="text-sm font-bold text-emerald-950">
                                        Migrasi Berhasil — {migrationSummary.project_name}
                                    </h2>
                                    <p className="mt-0.5 text-xs text-emerald-800">
                                        Seluruh data CSV sudah tersinkron ke kas, termin, pembelian, absensi, payroll, dan hutang subkon.
                                    </p>
                                </div>
                            </div>
                            <Link
                                href={route('construction.projects.show', migrationSummary.project_id)}
                                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
                            >
                                Buka Hub Proyek
                                <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
                            {[
                                { label: 'Pembayaran Klien', val: migrationSummary.payments_imported, skip: migrationSummary.payments_skipped },
                                { label: 'Pembelian Nota', val: migrationSummary.purchases_imported, skip: migrationSummary.purchases_skipped },
                                { label: 'Baris Absensi', val: migrationSummary.attendances_saved, skip: 0 },
                                { label: 'Batch Payroll', val: migrationSummary.payrolls_imported, skip: migrationSummary.payrolls_skipped },
                                { label: 'Subkon (SPK)', val: migrationSummary.subcontracts_imported, skip: migrationSummary.subcontracts_skipped },
                                { label: 'Master Baru', val: migrationSummary.accounts_created + migrationSummary.suppliers_created + migrationSummary.workers_created + migrationSummary.materials_upserted, skip: 0 },
                            ].map((m) => (
                                <div key={m.label} className="rounded-xl border border-emerald-200/70 bg-white px-3 py-2.5">
                                    <p className="text-[10px] font-semibold text-slate-500 uppercase">{m.label}</p>
                                    <p className="font-num mt-0.5 text-lg font-bold text-slate-900">{m.val}</p>
                                    {m.skip > 0 && (
                                        <p className="text-[10px] text-amber-700">{m.skip} duplikat dilewati</p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    {localError && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                            {localError}
                        </div>
                    )}

                    {/* Info Tip */}
                    <div className="flex items-start gap-3 rounded-2xl border border-sky-200/80 bg-sky-50/80 px-4 py-3.5 text-xs text-sky-900">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                        <p className="leading-relaxed">
                            <strong>Tips ekspor dari Holsite:</strong> Sebelum menekan tombol Ekspor di tab <em>Laporan Proyek</em>, ubah rentang tanggal ke <strong>awal proyek s/d hari ini</strong> (misal <code>01/11/2026 – 31/12/2026</code>) agar data bulan sebelumnya ikut terbawa. Impor bersifat <strong>idempoten</strong> (aman diunggah ulang tanpa data ganda).
                        </p>
                    </div>

                    {/* Step 1: Target Project & Optional Contract Settings */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                        <div className="mb-4 flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-500 text-white">
                                <ArrowLeftRight className="h-4 w-4" />
                            </span>
                            <div>
                                <h2 className="text-sm font-bold text-slate-900">1. Proyek Tujuan &amp; Kontrak</h2>
                                <p className="text-[11px] text-slate-500">Pilih proyek aktif penerima data impor Holsite.</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Proyek Tujuan <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative mt-1.5">
                                    <select
                                        value={projectId}
                                        onChange={(e) => handleSelectProject(e.target.value)}
                                        required
                                        className="h-10 w-full appearance-none rounded-[8px] border border-slate-200 bg-slate-50/70 pl-3 pr-9 text-xs font-semibold text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
                                    >
                                        {projects.length === 0 && <option value="">Belum ada proyek konstruksi</option>}
                                        {projects.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.code} · {p.name} ({p.client_name})
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Rekening Default (Fallback)
                                </label>
                                <div className="relative mt-1.5">
                                    <select
                                        value={defaultAccountId}
                                        onChange={(e) => setDefaultAccountId(e.target.value)}
                                        className="h-10 w-full appearance-none rounded-[8px] border border-slate-200 bg-slate-50/70 pl-3 pr-9 text-xs font-medium text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
                                    >
                                        {accounts.length === 0 && <option value="">Otomatis dibuat saat impor</option>}
                                        {accounts.map((a) => (
                                            <option key={a.id} value={a.id}>
                                                {a.code} · {a.name} ({formatRp(a.balance)})
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                </div>
                                <p className="mt-1 text-[10.5px] text-slate-400">
                                    Rekening dari kolom <em>Metode</em> di CSV (mis. Bank BCA, Annisa Intan Kencana) dibuat otomatis jika belum ada.
                                </p>
                            </div>
                        </div>

                        <div className="mt-4 border-t border-slate-100 pt-4">
                            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={updateContract}
                                    onChange={(e) => setUpdateContract(e.target.checked)}
                                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                                />
                                Sekaligus perbarui Nilai Kontrak &amp; Skema Termin proyek ini
                            </label>

                            {updateContract && (
                                <div className="mt-4 space-y-4 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div>
                                            <label className="text-xs font-semibold text-slate-700">Nilai Kontrak</label>
                                            <RupiahInput
                                                min={0}
                                                value={estimatedBudget}
                                                onValueChange={setEstimatedBudget}
                                                className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-semibold text-slate-700">Retensi (%)</label>
                                            <input
                                                type="number"
                                                min={0}
                                                max={50}
                                                step="0.5"
                                                value={retentionPercent}
                                                onChange={(e) => setRetentionPercent(Number(e.target.value || 0))}
                                                className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                                                Skema Termin
                                            </span>
                                            <button
                                                type="button"
                                                onClick={addTerm}
                                                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 ring-1 ring-slate-200 hover:bg-blue-50"
                                            >
                                                <Plus className="h-3 w-3" />
                                                Tambah Termin
                                            </button>
                                        </div>
                                        {terms.map((t, idx) => (
                                            <div key={idx} className="grid grid-cols-12 items-center gap-2">
                                                <input
                                                    type="text"
                                                    value={t.name}
                                                    onChange={(e) =>
                                                        setTerms((prev) =>
                                                            prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                                                        )
                                                    }
                                                    placeholder="Nama Termin"
                                                    className="col-span-5 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                                                />
                                                <RupiahInput
                                                    min={0}
                                                    value={t.amount}
                                                    onValueChange={(val) =>
                                                        setTerms((prev) =>
                                                            prev.map((x, i) =>
                                                                i === idx ? { ...x, amount: val } : x,
                                                            ),
                                                        )
                                                    }
                                                    placeholder="Nominal"
                                                    className="col-span-4 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-right text-xs font-semibold"
                                                />
                                                <div className="col-span-2">
                                                    <ConstructionDatePicker
                                                        value={t.target_date}
                                                        onChange={(val) =>
                                                            setTerms((prev) =>
                                                                prev.map((x, i) => (i === idx ? { ...x, target_date: val } : x)),
                                                            )
                                                        }
                                                        className="h-8 rounded-lg border border-slate-200 bg-white px-1.5 text-[11px]"
                                                    />
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setTerms((prev) => prev.filter((_, i) => i !== idx))}
                                                    className="col-span-1 flex justify-center text-slate-400 hover:text-rose-600"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Step 2: 6 CSV Upload Cards */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                        <div className="mb-4 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F3D91] text-white">
                                    <FileSpreadsheet className="h-4 w-4" />
                                </span>
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">2. Upload File CSV Ekspor Holsite</h2>
                                    <p className="text-[11px] text-slate-500">Pilih file mana saja yang ingin diimpor ({selectedFileCount} dipilih).</p>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                            {CSV_SLOTS.map((slot) => {
                                const Icon = slot.icon;
                                const picked = files[slot.key] ?? null;

                                return (
                                    <div
                                        key={slot.key}
                                        className={cn(
                                            'flex flex-col justify-between rounded-2xl border p-4 transition',
                                            picked
                                                ? 'border-emerald-300 bg-emerald-50/40'
                                                : 'border-dashed border-slate-300 bg-slate-50/50 hover:border-blue-300 hover:bg-blue-50/20',
                                        )}
                                    >
                                        <div>
                                            <div className="flex items-start justify-between gap-2">
                                                <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl shadow-xs', slot.iconBg)}>
                                                    <Icon className="h-4 w-4" />
                                                </span>
                                                <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
                                                    {slot.filename}
                                                </span>
                                            </div>
                                            <h3 className="mt-3 text-xs font-bold text-slate-900">{slot.label}</h3>
                                            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                                                {slot.description}
                                            </p>
                                        </div>

                                        <div className="mt-3.5">
                                            {picked ? (
                                                <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-[11px]">
                                                    <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-emerald-700">
                                                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                                        <span className="truncate">{picked.name}</span>
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleFilePick(slot.key, null)}
                                                        className="shrink-0 text-slate-400 hover:text-rose-600"
                                                        aria-label={`Hapus ${slot.label}`}
                                                    >
                                                        <X className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            ) : (
                                                <label className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700">
                                                    <Upload className="h-3.5 w-3.5" />
                                                    Pilih File CSV
                                                    <input
                                                        type="file"
                                                        accept=".csv,text/csv,text/plain"
                                                        className="hidden"
                                                        onChange={(e) => handleFilePick(slot.key, e.target.files?.[0] ?? null)}
                                                    />
                                                </label>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                            <button
                                type="button"
                                onClick={handleReset}
                                className="h-9 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                                Reset Pilihan
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="inline-flex h-9 items-center gap-2 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
                            >
                                <ArrowLeftRight className="h-3.5 w-3.5" />
                                {submitting ? 'Memproses Migrasi...' : 'Jalankan Migrasi Data'}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </ConstructionShell>
    );
}
