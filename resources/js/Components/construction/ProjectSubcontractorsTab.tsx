import * as React from 'react';
import { useMemo, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Briefcase,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Edit3,
    Eye,
    FileCheck,
    Handshake,
    Plus,
    Scale,
    Search,
    Trash2,
    TrendingUp,
    X,
} from 'lucide-react';
import { ImageLightbox } from '@/Components/ImageLightbox';
import {
    formatCompactRp,
    formatRp,
    PAYMENT_STATUS_META,
    SUBCONTRACT_TYPE_LABELS,
} from '@/lib/construction';
import { cn } from '@/lib/utils';
import { SimpleAccountOption, SubcontractRow, SubcontractTermRow } from './types';

interface ProjectSubcontractorsTabProps {
    projectId: number;
    projectName: string;
    todayIso: string;
    subcontracts: SubcontractRow[];
    suppliers: Array<{ id: number; code: string; name: string; category: string }>;
    accounts: SimpleAccountOption[];
    onBackToHub: () => void;
}

export function ProjectSubcontractorsTab({
    projectId,
    projectName,
    todayIso,
    subcontracts,
    suppliers,
    accounts,
    onBackToHub,
}: ProjectSubcontractorsTabProps) {
    const [listTab, setListTab] = useState<'active' | 'history'>('active');
    const [typeFilter, setTypeFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [perPage, setPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [detailTab, setDetailTab] = useState<'terms' | 'payments'>('terms');

    const [createOpen, setCreateOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [progressOpen, setProgressOpen] = useState(false);
    const [termsOpen, setTermsOpen] = useState(false);
    const [payTermTarget, setPayTermTarget] = useState<SubcontractTermRow | null>(null);
    const [previewProof, setPreviewProof] = useState<string | null>(null);

    const selected = useMemo(
        () => subcontracts.find((s) => s.id === selectedId) ?? null,
        [subcontracts, selectedId],
    );

    const createForm = useForm({
        supplier_id: '',
        vendor_name: '',
        contract_type: 'borongan',
        scope_title: '',
        scope_notes: '',
        contract_value: 0,
        retention_percent: 5,
        start_date: todayIso,
        end_date: '',
        terms: [
            { name: 'DP / Uang Muka', percentage: 30, amount: 0, required_progress_percent: 0, target_date: '' },
            { name: 'Termin I', percentage: 40, amount: 0, required_progress_percent: 50, target_date: '' },
            { name: 'Pelunasan', percentage: 30, amount: 0, required_progress_percent: 100, target_date: '' },
        ],
    });

    const editForm = useForm({
        vendor_name: '',
        contract_type: 'borongan',
        scope_title: '',
        scope_notes: '',
        contract_value: 0,
        retention_percent: 0,
        start_date: todayIso,
        end_date: '',
        status: 'active',
    });

    const progressForm = useForm({
        progress_date: todayIso,
        progress_percent: 0,
        notes: '',
    });

    const termsForm = useForm({
        terms: [] as Array<{
            id?: number;
            name: string;
            percentage: number;
            amount: number;
            required_progress_percent: number;
            target_date: string;
            notes: string;
        }>,
    });

    const payForm = useForm({
        term_id: '',
        account_id: accounts[0]?.id ? String(accounts[0].id) : '',
        payment_date: todayIso,
        amount: 0,
        reference_number: '',
        notes: '',
        proof: null as File | null,
    });

    const activeContracts = useMemo(() => subcontracts.filter((s) => s.status === 'active'), [subcontracts]);
    const totalActiveValue = useMemo(() => activeContracts.reduce((s, c) => s + c.contract_value, 0), [activeContracts]);
    const totalDebtTerms = useMemo(
        () => subcontracts.filter((s) => s.status !== 'cancelled').reduce((s, c) => s + c.remaining_amount, 0),
        [subcontracts],
    );

    const filteredList = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return subcontracts.filter((s) => {
            if (listTab === 'active' && s.status !== 'active') {
                return false;
            }
            if (listTab === 'history' && s.status === 'active') {
                return false;
            }
            if (typeFilter !== 'all' && s.contract_type !== typeFilter) {
                return false;
            }
            if (statusFilter !== 'all' && s.status !== statusFilter) {
                return false;
            }
            if (!q) {
                return true;
            }
            return (
                s.ref_no.toLowerCase().includes(q) ||
                s.vendor_name.toLowerCase().includes(q) ||
                s.scope_title.toLowerCase().includes(q)
            );
        });
    }, [subcontracts, listTab, typeFilter, statusFilter, searchQuery]);

    const totalPages = Math.max(1, Math.ceil(filteredList.length / perPage));
    const currentPage = Math.min(page, totalPages);
    const pagedList = filteredList.slice((currentPage - 1) * perPage, currentPage * perPage);

    const applyPercentToTerms = (val: number) => {
        createForm.setData((prev) => ({
            ...prev,
            contract_value: val,
            terms: prev.terms.map((t) => ({ ...t, amount: Math.round((val * Number(t.percentage || 0)) / 100) })),
        }));
    };

    const openEdit = (s: SubcontractRow) => {
        editForm.setData({
            vendor_name: s.vendor_name,
            contract_type: s.contract_type,
            scope_title: s.scope_title,
            scope_notes: s.scope_notes ?? '',
            contract_value: s.contract_value,
            retention_percent: s.retention_percent,
            start_date: s.start_date,
            end_date: s.end_date ?? '',
            status: s.status,
        });
        setEditOpen(true);
    };

    const openProgress = (s: SubcontractRow) => {
        progressForm.setData({
            progress_date: todayIso,
            progress_percent: s.progress_percent,
            notes: '',
        });
        setProgressOpen(true);
    };

    const openSyncTerms = (s: SubcontractRow) => {
        termsForm.setData(
            'terms',
            s.terms.length > 0
                ? s.terms.map((t) => ({
                      id: t.id,
                      name: t.name,
                      percentage: t.percentage,
                      amount: t.amount,
                      required_progress_percent: t.required_progress_percent,
                      target_date: t.target_date ?? '',
                      notes: t.notes ?? '',
                  }))
                : [{ name: 'Termin I', percentage: 100, amount: s.contract_value, required_progress_percent: 100, target_date: '', notes: '' }],
        );
        setTermsOpen(true);
    };

    const openPayTerm = (t: SubcontractTermRow) => {
        setPayTermTarget(t);
        payForm.setData({
            term_id: String(t.id),
            account_id: accounts[0]?.id ? String(accounts[0].id) : '',
            payment_date: todayIso,
            amount: t.remaining_amount,
            reference_number: '',
            notes: '',
            proof: null,
        });
    };

    const getStatusBadge = (status: string) => {
        if (status === 'completed') {
            return (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                    Selesai
                </span>
            );
        }
        if (status === 'cancelled') {
            return (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    Dibatalkan
                </span>
            );
        }
        return (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Aktif
            </span>
        );
    };

    return (
        <div className="space-y-5">
            {selected ? (
                /* DETAIL VIEW (HOLSITE SPK DETAIL) */
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-3">
                            <button
                                type="button"
                                onClick={() => setSelectedId(null)}
                                aria-label="Kembali ke Daftar SPK"
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs hover:bg-slate-50"
                            >
                                <ArrowLeft className="h-4 w-4" />
                            </button>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-md bg-[#12203B] px-2 py-0.5 font-mono text-[10.5px] font-bold text-amber-300">
                                        {selected.ref_no}
                                    </span>
                                    <h1 className="text-xl font-bold text-slate-900">{selected.vendor_name}</h1>
                                    <span className="rounded-md bg-violet-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-violet-700">
                                        {SUBCONTRACT_TYPE_LABELS[selected.contract_type] ?? selected.contract_type}
                                    </span>
                                </div>
                                <p className="mt-0.5 text-xs text-slate-500">{selected.scope_title}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => openEdit(selected)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                            >
                                <Edit3 className="h-3.5 w-3.5" />
                                Ubah Kontrak
                            </button>
                            <button
                                type="button"
                                onClick={() => openProgress(selected)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm hover:brightness-105"
                            >
                                <TrendingUp className="h-3.5 w-3.5" />
                                Catat Progress
                            </button>
                        </div>
                    </div>

                    {/* 4 Detail KPIs */}
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <div className="rounded-2xl border border-indigo-200/70 bg-gradient-to-b from-indigo-50/90 via-white to-white p-5 shadow-xs">
                            <p className="text-xs font-semibold text-slate-600">Progress Fisik</p>
                            <p className="font-num mt-2 text-2xl font-bold text-indigo-700">{selected.progress_percent}%</p>
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-indigo-100">
                                <div className="h-full rounded-full bg-indigo-600" style={{ width: `${selected.progress_percent}%` }} />
                            </div>
                        </div>
                        <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                            <p className="text-xs font-semibold text-slate-600">Nilai Kontrak</p>
                            <p className="font-num mt-2 text-2xl font-bold text-slate-900">{formatCompactRp(selected.contract_value)}</p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                                {selected.terms.length} termin · Retensi {selected.retention_percent}%
                            </p>
                        </div>
                        <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                            <p className="text-xs font-semibold text-slate-600">Sudah Dibayar</p>
                            <p className="font-num mt-2 text-2xl font-bold text-emerald-700">{formatCompactRp(selected.paid_amount)}</p>
                            <p className="mt-0.5 text-[11px] text-emerald-600">
                                {selected.terms.filter((t) => t.status === 'paid').length} dari {selected.terms.length} termin lunas
                            </p>
                        </div>
                        <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                            <p className="text-xs font-semibold text-slate-600">Sisa Hutang SPK</p>
                            <p className="font-num mt-2 text-2xl font-bold text-rose-700">{formatCompactRp(selected.remaining_amount)}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        <div className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-white p-5 text-xs shadow-xs">
                            <h4 className="font-bold text-slate-900">Informasi Kontrak</h4>
                            <p className="font-semibold text-slate-800">{selected.scope_title}</p>
                            {selected.scope_notes && <p className="whitespace-pre-line text-slate-600">{selected.scope_notes}</p>}
                            <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                                <div>
                                    <span className="text-slate-400">Tanggal Mulai:</span>{' '}
                                    <strong>{selected.start_date_formatted}</strong>
                                </div>
                                <div>
                                    <span className="text-slate-400">Estimasi Selesai:</span>{' '}
                                    <strong>{selected.end_date_formatted || '-'}</strong>
                                </div>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                            <div className="mb-3 flex items-center justify-between">
                                <h4 className="text-xs font-bold text-slate-900">Riwayat Progress Pekerjaan</h4>
                                <button
                                    type="button"
                                    onClick={() => openProgress(selected)}
                                    className="text-[11px] font-semibold text-blue-600 hover:underline"
                                >
                                    + Update Progress
                                </button>
                            </div>
                            {selected.progress_logs.length === 0 ? (
                                <p className="py-4 text-center text-xs text-slate-400">Belum ada log progress.</p>
                            ) : (
                                <div className="max-h-40 space-y-2 overflow-y-auto">
                                    {selected.progress_logs.map((pl) => (
                                        <div key={pl.id} className="flex items-start justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                                            <div>
                                                <p className="font-semibold text-slate-800">{pl.progress_date_formatted}</p>
                                                <p className="text-[11px] text-slate-500">{pl.notes || '-'}</p>
                                            </div>
                                            <span className="font-num rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                                                {pl.progress_percent}%
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
                            <div className="inline-flex items-center gap-1 rounded-full bg-slate-100 p-1">
                                <button
                                    type="button"
                                    onClick={() => setDetailTab('terms')}
                                    className={cn(
                                        'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                        detailTab === 'terms' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600',
                                    )}
                                >
                                    Jadwal Termin ({selected.terms.length})
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDetailTab('payments')}
                                    className={cn(
                                        'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                        detailTab === 'payments' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600',
                                    )}
                                >
                                    Riwayat Pembayaran ({selected.payments.length})
                                </button>
                            </div>
                            {detailTab === 'terms' && (
                                <button
                                    type="button"
                                    onClick={() => openSyncTerms(selected)}
                                    className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    Atur Termin
                                </button>
                            )}
                        </div>

                        {detailTab === 'terms' ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Termin</th>
                                            <th className="px-3 py-3 text-center">Syarat Progress</th>
                                            <th className="px-3 py-3">Target</th>
                                            <th className="px-3 py-3 text-right">Nominal</th>
                                            <th className="px-3 py-3 text-right">Dibayar</th>
                                            <th className="px-3 py-3 text-right">Sisa</th>
                                            <th className="px-3 py-3">Status</th>
                                            <th className="px-5 py-3 text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {selected.terms.map((t) => {
                                            const eligible = selected.progress_percent >= t.required_progress_percent;
                                            const sm = PAYMENT_STATUS_META[t.status] ?? PAYMENT_STATUS_META.unpaid;
                                            return (
                                                <tr key={t.id}>
                                                    <td className="px-5 py-3 font-semibold text-slate-900">{t.name}</td>
                                                    <td className="px-3 py-3 text-center">
                                                        <span
                                                            className={cn(
                                                                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold',
                                                                eligible
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : 'bg-amber-50 text-amber-800',
                                                            )}
                                                        >
                                                            {eligible && <CheckCircle2 className="h-3 w-3" />}
                                                            {t.required_progress_percent}%
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-500">{t.target_date_formatted || '-'}</td>
                                                    <td className="font-num px-3 py-3 text-right font-semibold">{formatRp(t.amount)}</td>
                                                    <td className="font-num px-3 py-3 text-right text-emerald-700">{formatRp(t.paid_amount)}</td>
                                                    <td className="font-num px-3 py-3 text-right font-bold">{formatRp(t.remaining_amount)}</td>
                                                    <td className="px-3 py-3">
                                                        <span className={cn('rounded-full px-2.5 py-0.5 text-[10px] font-semibold', sm.badgeClass)}>
                                                            {sm.label}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3 text-right">
                                                        {t.remaining_amount > 0 ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => openPayTerm(t)}
                                                                className="rounded-lg bg-[#1D4ED8] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#1E40AF]"
                                                            >
                                                                Bayar
                                                            </button>
                                                        ) : (
                                                            <span className="text-[11px] font-semibold text-emerald-700">Lunas</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Ref</th>
                                            <th className="px-3 py-3">Tgl Bayar</th>
                                            <th className="px-3 py-3">Termin</th>
                                            <th className="px-3 py-3">Rekening</th>
                                            <th className="px-3 py-3 text-right">Nominal</th>
                                            <th className="px-3 py-3">Bukti</th>
                                            <th className="px-5 py-3 text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {selected.payments.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                                                    Belum ada riwayat pembayaran termin SPK ini.
                                                </td>
                                            </tr>
                                        ) : (
                                            selected.payments.map((sp) => (
                                                <tr key={sp.id}>
                                                    <td className="px-5 py-3 font-mono text-[11px] font-bold text-[#12203B]">{sp.ref_no}</td>
                                                    <td className="px-3 py-3 text-slate-600">{sp.payment_date_formatted}</td>
                                                    <td className="px-3 py-3 font-medium text-slate-800">{sp.term_name}</td>
                                                    <td className="px-3 py-3 text-slate-600">{sp.account_name}</td>
                                                    <td className="font-num px-3 py-3 text-right font-bold text-slate-900">{formatRp(sp.amount)}</td>
                                                    <td className="px-3 py-3">
                                                        {sp.proof_url ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => setPreviewProof(sp.proof_url)}
                                                                className="text-[11px] font-semibold text-blue-600 hover:underline"
                                                            >
                                                                Lihat
                                                            </button>
                                                        ) : (
                                                            <span className="text-slate-300">-</span>
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3 text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                if (confirm(`Batalkan pembayaran ${sp.ref_no}?`)) {
                                                                    router.delete(
                                                                        route('construction.projects.subcontracts.payments.destroy', [projectId, selected.id, sp.id]),
                                                                        { preserveScroll: true },
                                                                    );
                                                                }
                                                            }}
                                                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                /* LIST VIEW */
                <>
                    {/* Holsite Clean Top Header */}
                    <div className="flex items-start gap-3">
                        <button
                            type="button"
                            onClick={onBackToHub}
                            aria-label="Kembali ke Menu Proyek"
                            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                        >
                            <ArrowLeft className="h-4 w-4" />
                        </button>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Subkon &amp; Borongan</h1>
                            <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                                Subkon, progress pekerjaan, dan pembayaran.
                            </p>
                        </div>
                    </div>

                    {/* 3 Gradient-Tinted KPI Cards */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                    <Handshake className="h-3.5 w-3.5" />
                                </span>
                                Nilai Kontrak Aktif
                            </div>
                            <p className="font-num mt-3 text-[24px] font-bold tracking-tight text-slate-900">
                                {formatRp(totalActiveValue)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">Dari proyek ini</p>
                        </div>

                        <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                    <FileCheck className="h-3.5 w-3.5" />
                                </span>
                                Kontrak Aktif
                            </div>
                            <p className="font-num mt-3 text-[24px] font-bold tracking-tight text-slate-900">
                                {activeContracts.length}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">Jumlah kontrak berjalan</p>
                        </div>

                        <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                    <Scale className="h-3.5 w-3.5" />
                                </span>
                                Hutang Termin
                            </div>
                            <p className="font-num mt-3 text-[24px] font-bold tracking-tight text-slate-900">
                                {formatRp(totalDebtTerms)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">Belum dibayarkan ke mitra</p>
                        </div>
                    </div>

                    {/* Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                            <button
                                type="button"
                                onClick={() => {
                                    setListTab('active');
                                    setPage(1);
                                }}
                                className={cn(
                                    'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                    listTab === 'active'
                                        ? 'bg-white text-blue-600 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                Kontrak Aktif
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setListTab('history');
                                    setPage(1);
                                }}
                                className={cn(
                                    'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                    listTab === 'history'
                                        ? 'bg-white text-blue-600 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                Riwayat Kontrak
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => setCreateOpen(true)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            Tambah Kontrak
                        </button>
                    </div>

                    {/* Main Card */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                    <Briefcase className="h-4 w-4" />
                                </span>
                                <h2 className="text-sm font-bold text-slate-900">
                                    {listTab === 'active' ? 'Daftar Kontrak Aktif' : 'Riwayat Kontrak Subkon'}
                                </h2>
                                <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                                    {projectName}
                                </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    value={typeFilter}
                                    onChange={(e) => {
                                        setTypeFilter(e.target.value);
                                        setPage(1);
                                    }}
                                    aria-label="Filter jenis kontrak"
                                    className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                >
                                    <option value="all">Semua Jenis</option>
                                    {Object.entries(SUBCONTRACT_TYPE_LABELS).map(([k, l]) => (
                                        <option key={k} value={k}>
                                            {l}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => {
                                        setStatusFilter(e.target.value);
                                        setPage(1);
                                    }}
                                    aria-label="Filter status kontrak"
                                    className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                >
                                    <option value="all">Semua Status</option>
                                    <option value="active">Aktif</option>
                                    <option value="completed">Selesai</option>
                                    <option value="cancelled">Dibatalkan</option>
                                </select>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => {
                                            setSearchQuery(e.target.value);
                                            setPage(1);
                                        }}
                                        placeholder="Cari nama vendor..."
                                        className="h-9 w-48 rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">ID Kontrak</th>
                                        <th className="px-4 py-3">Mitra / Vendor</th>
                                        <th className="px-4 py-3">Jenis Kontrak</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Nilai Kontrak</th>
                                        <th className="px-5 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {pagedList.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-5 py-16 text-center">
                                                <Handshake className="mx-auto mb-2.5 h-9 w-9 text-slate-300" />
                                                <p className="text-sm font-bold text-slate-700">Belum Ada Kontrak</p>
                                                <p className="mt-1 text-xs text-slate-400">
                                                    Belum ada kontrak subkon / borongan yang tercatat.
                                                </p>
                                            </td>
                                        </tr>
                                    ) : (
                                        pagedList.map((s) => (
                                            <tr key={s.id} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                        {s.ref_no}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="font-semibold text-slate-900">{s.vendor_name}</p>
                                                    <p className="text-[11px] text-slate-400">{s.scope_title}</p>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <span className="inline-flex rounded-md border border-violet-200/70 bg-violet-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-violet-700">
                                                        {SUBCONTRACT_TYPE_LABELS[s.contract_type] ?? s.contract_type}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5">{getStatusBadge(s.status)}</td>
                                                <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                    {formatRp(s.contract_value)}
                                                </td>
                                                <td className="px-5 py-3.5 text-right">
                                                    <div className="inline-flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelectedId(s.id)}
                                                            title="Lihat Detail SPK"
                                                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                        >
                                                            <Eye className="h-3.5 w-3.5" />
                                                        </button>
                                                        {s.payments.length === 0 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    if (confirm(`Hapus SPK ${s.ref_no}?`)) {
                                                                        router.delete(route('construction.projects.subcontracts.destroy', [projectId, s.id]), { preserveScroll: true });
                                                                    }
                                                                }}
                                                                title="Hapus SPK"
                                                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination Footer */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                            <div className="flex items-center gap-2.5">
                                <select
                                    value={perPage}
                                    onChange={(e) => {
                                        setPerPage(Number(e.target.value));
                                        setPage(1);
                                    }}
                                    aria-label="Baris per halaman"
                                    className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700"
                                >
                                    <option value={10}>10</option>
                                    <option value={25}>25</option>
                                    <option value={50}>50</option>
                                </select>
                                <span>
                                    Menampilkan {pagedList.length} dari {filteredList.length} data
                                </span>
                            </div>
                            <div className="inline-flex items-center gap-1">
                                <button
                                    type="button"
                                    disabled={currentPage <= 1}
                                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                                >
                                    <ChevronLeft className="h-3.5 w-3.5" />
                                </button>
                                <span className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-[#1D4ED8] px-2 text-xs font-bold text-white">
                                    {currentPage}
                                </span>
                                <button
                                    type="button"
                                    disabled={currentPage >= totalPages}
                                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                                >
                                    <ChevronRight className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* MODAL: TAMBAH KONTRAK SPK */}
            {createOpen && (
                <div onClick={() => setCreateOpen(false)} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
                    <div onClick={(e) => e.stopPropagation()} className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="text-sm font-bold text-slate-900">Tambah Kontrak Subkon / Borongan (SPK)</h3>
                            <button type="button" onClick={() => setCreateOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="h-4 w-4" /></button>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                createForm.post(route('construction.projects.subcontracts.store', projectId), {
                                    preserveScroll: true,
                                    onSuccess: () => setCreateOpen(false),
                                });
                            }}
                            className="flex min-h-0 flex-1 flex-col"
                        >
                            <div className="space-y-3.5 overflow-y-auto p-6">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Mitra / Vendor *</label>
                                        <input
                                            type="text"
                                            required
                                            list="subkon-vendors"
                                            value={createForm.data.vendor_name}
                                            onChange={(e) => {
                                                const name = e.target.value;
                                                const matched = suppliers.find((s) => s.name === name);
                                                createForm.setData((prev) => ({
                                                    ...prev,
                                                    vendor_name: name,
                                                    supplier_id: matched ? String(matched.id) : '',
                                                }));
                                            }}
                                            placeholder="Pilih / ketik nama subkon..."
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                        />
                                        <datalist id="subkon-vendors">
                                            {suppliers.map((s) => <option key={s.id} value={s.name} />)}
                                        </datalist>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Jenis Kontrak</label>
                                        <select
                                            value={createForm.data.contract_type}
                                            onChange={(e) => createForm.setData('contract_type', e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                                        >
                                            {Object.entries(SUBCONTRACT_TYPE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Lingkup Pekerjaan *</label>
                                    <input
                                        type="text"
                                        required
                                        value={createForm.data.scope_title}
                                        onChange={(e) => createForm.setData('scope_title', e.target.value)}
                                        placeholder="Misal: Pekerjaan Rangka Atap Baja Ringan"
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                    <div className="col-span-2 sm:col-span-1">
                                        <label className="text-xs font-semibold text-slate-700">Nilai Kontrak (Rp)</label>
                                        <input
                                            type="number"
                                            min={1}
                                            required
                                            value={createForm.data.contract_value || ''}
                                            onChange={(e) => applyPercentToTerms(Number(e.target.value || 0))}
                                            className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Retensi (%)</label>
                                        <input
                                            type="number"
                                            min={0}
                                            max={50}
                                            step="0.5"
                                            value={createForm.data.retention_percent}
                                            onChange={(e) => createForm.setData('retention_percent', Number(e.target.value || 0))}
                                            className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Tgl Mulai</label>
                                        <input
                                            type="date"
                                            required
                                            value={createForm.data.start_date}
                                            onChange={(e) => createForm.setData('start_date', e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2 text-xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Est. Selesai</label>
                                        <input
                                            type="date"
                                            value={createForm.data.end_date}
                                            onChange={(e) => createForm.setData('end_date', e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2 text-xs"
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                                    <p className="text-[10.5px] font-bold text-slate-600 uppercase">Skema Termin &amp; Syarat Progress (%)</p>
                                    {createForm.data.terms.map((t, idx) => (
                                        <div key={idx} className="grid grid-cols-12 gap-2">
                                            <input
                                                type="text"
                                                value={t.name}
                                                onChange={(e) => {
                                                    const next = [...createForm.data.terms];
                                                    next[idx] = { ...next[idx], name: e.target.value };
                                                    createForm.setData('terms', next);
                                                }}
                                                className="col-span-4 h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                                            />
                                            <input
                                                type="number"
                                                min={0}
                                                max={100}
                                                placeholder="%"
                                                value={t.percentage}
                                                onChange={(e) => {
                                                    const pct = Number(e.target.value || 0);
                                                    const next = [...createForm.data.terms];
                                                    next[idx] = {
                                                        ...next[idx],
                                                        percentage: pct,
                                                        amount: Math.round((createForm.data.contract_value * pct) / 100),
                                                    };
                                                    createForm.setData('terms', next);
                                                }}
                                                className="col-span-2 font-num h-8 rounded-lg border border-slate-200 bg-white px-2 text-right text-xs"
                                            />
                                            <input
                                                type="number"
                                                min={0}
                                                placeholder="Rp"
                                                value={t.amount}
                                                onChange={(e) => {
                                                    const next = [...createForm.data.terms];
                                                    next[idx] = { ...next[idx], amount: Number(e.target.value || 0) };
                                                    createForm.setData('terms', next);
                                                }}
                                                className="col-span-4 font-num h-8 rounded-lg border border-slate-200 bg-white px-2 text-right text-xs font-semibold"
                                            />
                                            <input
                                                type="number"
                                                min={0}
                                                max={100}
                                                title="Syarat Progress (%)"
                                                value={t.required_progress_percent}
                                                onChange={(e) => {
                                                    const next = [...createForm.data.terms];
                                                    next[idx] = { ...next[idx], required_progress_percent: Number(e.target.value || 0) };
                                                    createForm.setData('terms', next);
                                                }}
                                                className="col-span-2 font-num h-8 rounded-lg border border-indigo-200 bg-white px-2 text-center text-xs font-bold text-indigo-700"
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
                                <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600">Batal</button>
                                <button type="submit" disabled={createForm.processing} className="rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 py-2 text-xs font-semibold text-white">Simpan SPK</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: UBAH KONTRAK */}
            {editOpen && selected && (
                <div onClick={() => setEditOpen(false)} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
                    <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="text-sm font-bold text-slate-900">Ubah Kontrak — {selected.ref_no}</h3>
                            <button type="button" onClick={() => setEditOpen(false)} className="text-slate-400"><X className="h-4 w-4" /></button>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                editForm.put(route('construction.projects.subcontracts.update', [projectId, selected.id]), {
                                    preserveScroll: true,
                                    onSuccess: () => setEditOpen(false),
                                });
                            }}
                            className="space-y-3.5 p-6"
                        >
                            <input
                                type="text"
                                required
                                value={editForm.data.vendor_name}
                                onChange={(e) => editForm.setData('vendor_name', e.target.value)}
                                className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                placeholder="Vendor"
                            />
                            <input
                                type="text"
                                required
                                value={editForm.data.scope_title}
                                onChange={(e) => editForm.setData('scope_title', e.target.value)}
                                className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                placeholder="Lingkup Pekerjaan"
                            />
                            <div className="grid grid-cols-3 gap-2.5">
                                <input type="number" value={editForm.data.contract_value} onChange={(e) => editForm.setData('contract_value', Number(e.target.value || 0))} className="font-num h-9 rounded-xl border border-slate-200 px-2.5 text-xs font-bold" />
                                <input type="number" step="0.5" value={editForm.data.retention_percent} onChange={(e) => editForm.setData('retention_percent', Number(e.target.value || 0))} className="font-num h-9 rounded-xl border border-slate-200 px-2.5 text-xs" />
                                <select value={editForm.data.status} onChange={(e) => editForm.setData('status', e.target.value)} className="h-9 rounded-xl border border-slate-200 bg-white px-2 text-xs">
                                    <option value="active">Aktif</option>
                                    <option value="completed">Selesai</option>
                                    <option value="cancelled">Dibatalkan</option>
                                </select>
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button type="button" onClick={() => setEditOpen(false)} className="rounded-xl border px-4 py-2 text-xs">Batal</button>
                                <button type="submit" className="rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 py-2 text-xs font-semibold text-white">Simpan</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: CATAT PROGRESS */}
            {progressOpen && selected && (
                <div onClick={() => setProgressOpen(false)} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
                    <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="text-sm font-bold text-slate-900">Catat Progress — {selected.ref_no}</h3>
                            <button type="button" onClick={() => setProgressOpen(false)} className="text-slate-400"><X className="h-4 w-4" /></button>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                progressForm.post(route('construction.projects.subcontracts.progress.store', [projectId, selected.id]), {
                                    preserveScroll: true,
                                    onSuccess: () => setProgressOpen(false),
                                });
                            }}
                            className="space-y-3 p-6"
                        >
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Tanggal Opname</label>
                                <input type="date" required value={progressForm.data.progress_date} onChange={(e) => progressForm.setData('progress_date', e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs" />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Progress Kumulatif (%)</label>
                                <input type="number" min={0} max={100} required value={progressForm.data.progress_percent} onChange={(e) => progressForm.setData('progress_percent', Number(e.target.value || 0))} className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold" />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Catatan</label>
                                <input type="text" value={progressForm.data.notes} onChange={(e) => progressForm.setData('notes', e.target.value)} placeholder="Contoh: Rangka kuda-kuda selesai terpasang" className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs" />
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setProgressOpen(false)} className="rounded-xl border px-4 py-2 text-xs">Batal</button>
                                <button type="submit" className="rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 py-2 text-xs font-semibold text-white">Simpan</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: ATUR TERMIN */}
            {termsOpen && selected && (
                <div onClick={() => setTermsOpen(false)} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
                    <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="text-sm font-bold text-slate-900">Atur Termin — {selected.ref_no}</h3>
                            <button type="button" onClick={() => setTermsOpen(false)} className="text-slate-400"><X className="h-4 w-4" /></button>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                termsForm.put(route('construction.projects.subcontracts.terms.sync', [projectId, selected.id]), {
                                    preserveScroll: true,
                                    onSuccess: () => setTermsOpen(false),
                                });
                            }}
                            className="space-y-3 p-6"
                        >
                            {termsForm.data.terms.map((t, idx) => (
                                <div key={idx} className="grid grid-cols-12 gap-2">
                                    <input type="text" required value={t.name} onChange={(e) => {
                                        const next = [...termsForm.data.terms]; next[idx] = { ...next[idx], name: e.target.value }; termsForm.setData('terms', next);
                                    }} className="col-span-5 h-8 rounded-lg border px-2 text-xs" />
                                    <input type="number" required value={t.amount} onChange={(e) => {
                                        const next = [...termsForm.data.terms]; next[idx] = { ...next[idx], amount: Number(e.target.value || 0) }; termsForm.setData('terms', next);
                                    }} className="col-span-4 font-num h-8 rounded-lg border px-2 text-right text-xs font-bold" />
                                    <input type="number" min={0} max={100} value={t.required_progress_percent} onChange={(e) => {
                                        const next = [...termsForm.data.terms]; next[idx] = { ...next[idx], required_progress_percent: Number(e.target.value || 0) }; termsForm.setData('terms', next);
                                    }} className="col-span-3 font-num h-8 rounded-lg border border-indigo-200 px-2 text-center text-xs font-bold text-indigo-700" title="Syarat %" />
                                </div>
                            ))}
                            <button
                                type="button"
                                onClick={() => termsForm.setData('terms', [...termsForm.data.terms, { name: 'Termin Baru', percentage: 0, amount: 0, required_progress_percent: 100, target_date: '', notes: '' }])}
                                className="text-xs font-semibold text-blue-600 hover:underline"
                            >
                                + Tambah Termin
                            </button>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button type="button" onClick={() => setTermsOpen(false)} className="rounded-xl border px-4 py-2 text-xs">Batal</button>
                                <button type="submit" className="rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 py-2 text-xs font-semibold text-white">Simpan Termin</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: BAYAR TERMIN SUBKON */}
            {payTermTarget && selected && (
                <div onClick={() => setPayTermTarget(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
                    <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="text-sm font-bold text-slate-900">Bayar {payTermTarget.name}</h3>
                            <button type="button" onClick={() => setPayTermTarget(null)} className="text-slate-400"><X className="h-4 w-4" /></button>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                payForm.post(route('construction.projects.subcontracts.payments.store', [projectId, selected.id]), {
                                    preserveScroll: true,
                                    forceFormData: true,
                                    onSuccess: () => setPayTermTarget(null),
                                });
                            }}
                            className="space-y-3 p-6"
                        >
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Rekening / Kas *</label>
                                <select required value={payForm.data.account_id} onChange={(e) => payForm.setData('account_id', e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs">
                                    {accounts.map((acc) => <option key={acc.id} value={acc.id}>{acc.code} · {acc.name}</option>)}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tanggal Bayar</label>
                                    <input type="date" required value={payForm.data.payment_date} onChange={(e) => payForm.setData('payment_date', e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs" />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Nominal (Rp)</label>
                                    <input type="number" min={1} max={payTermTarget.remaining_amount} required value={payForm.data.amount} onChange={(e) => payForm.setData('amount', Number(e.target.value || 0))} className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs font-bold" />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Bukti Transfer (Opsional)</label>
                                <input type="file" accept="image/*,.pdf" onChange={(e) => payForm.setData('proof', e.target.files?.[0] ?? null)} className="mt-1 w-full text-xs" />
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button type="button" onClick={() => setPayTermTarget(null)} className="rounded-xl border px-4 py-2 text-xs">Batal</button>
                                <button type="submit" disabled={payForm.processing} className="rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 py-2 text-xs font-semibold text-white">Simpan Pembayaran</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {previewProof && (
                <ImageLightbox images={[{ url: previewProof, name: 'Bukti Pembayaran Subkon' }]} onClose={() => setPreviewProof(null)} />
            )}
        </div>
    );
}
