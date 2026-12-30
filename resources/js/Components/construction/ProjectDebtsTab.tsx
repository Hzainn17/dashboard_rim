import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Calendar,
    CalendarClock,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Eye,
    FileSpreadsheet,
    FileText,
    FolderOpen,
    Handshake,
    Info,
    Landmark,
    MoreHorizontal,
    Package,
    Paperclip,
    Plus,
    Receipt,
    Scale,
    Search,
    Store,
    Trash2,
    TrendingDown,
    TrendingUp,
    UploadCloud,
    Users,
    Wallet,
    Wrench,
    X,
} from 'lucide-react';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { DEBT_CATEGORY_LABELS, formatRp, PAYMENT_STATUS_META } from '@/lib/construction';
import { cn } from '@/lib/utils';

export interface ProjectDebtRow {
    id: number;
    ref_no: string;
    project_id?: number | null;
    project_code?: string;
    project_name?: string;
    project_label?: string;
    direction: 'payable' | 'receivable';
    category: string;
    source_type: string | null;
    counterparty_name: string;
    reference_number?: string | null;
    transaction_date?: string;
    transaction_date_slash?: string;
    due_date?: string | null;
    due_date_formatted: string | null;
    days_until_due?: number | null;
    is_overdue: boolean;
    total_amount: number;
    paid_amount: number;
    remaining_amount: number;
    status: string;
    notes: string | null;
    source_items?: Array<{
        title: string;
        subtitle: string;
        amount: number;
    }>;
    source_terms?: Array<{
        id: number;
        name: string;
        amount: number;
    }>;
    payments?: Array<{
        id: number;
        payment_date: string;
        payment_date_iso?: string;
        amount: number;
        account_name: string | null;
        reference_number: string | null;
        notes?: string | null;
        proof_url?: string | null;
        is_subcontract_payment?: boolean;
        subcontract_id?: number;
        project_id?: number;
    }>;
}

export interface ClientReceivableDocument {
    project_id: number;
    project_code: string;
    project_name: string;
    invoice_ref: string;
    client_name: string;
    reference_number: string | null;
    contract_value: number;
    paid_amount: number;
    remaining_amount: number;
    status: string;
    due_date: string | null;
    due_date_formatted: string | null;
    days_until_due: number | null;
    is_overdue: boolean;
    transaction_date: string;
    transaction_date_slash: string;
    terms: Array<{
        id: number;
        name: string;
        amount: number;
        paid_amount: number;
        remaining_amount: number;
        target_date_formatted: string | null;
        status: string;
    }>;
    payments: Array<{
        id: number;
        ref_no: string;
        payment_date: string;
        payment_date_iso: string;
        term_name: string;
        amount: number;
        account_name: string | null;
        reference_number: string | null;
        notes: string | null;
        proof_url: string | null;
    }>;
}

export interface DebtProjectOption {
    id: number;
    code: string;
    name: string;
    client_name?: string;
    client_receivable: number;
}

interface ProjectDebtsTabProps {
    projectId?: number;
    projectCode?: string;
    projectName?: string;
    projects?: DebtProjectOption[];
    clientReceivables?: ClientReceivableDocument[];
    subtitle?: string;
    backLabel?: string;
    todayIso: string;
    clientReceivable: number;
    debts: ProjectDebtRow[];
    suppliers: Array<{ id: number; code: string; name: string; category: string }>;
    accounts?: Array<{ id: number; code: string; name: string; account_type: string }>;
    onBackToHub: () => void;
    onOpenPayDebt?: (debt: ProjectDebtRow) => void;
}

const SOURCE_LABELS: Record<string, string> = {
    purchase: 'Pembelian',
    subcontract: 'Termin Subkon',
    subcontract_term: 'Termin Subkon',
    equipment_rental: 'Sewa Alat',
    manual: 'Manual',
};

const FORM_CONTROL_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3.5 text-[12.5px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none';
const FORM_SELECT_CLASS = `${FORM_CONTROL_CLASS} appearance-none pr-9 cursor-pointer`;
const FORM_DISABLED_CLASS =
    'h-10 w-full truncate rounded-[8px] border border-slate-200/60 bg-[#EEF2F6]/80 px-3.5 text-[12.5px] font-medium text-slate-500 cursor-not-allowed';
const FORM_DATE_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3.5 text-[12.5px] font-medium text-slate-800 shadow-none hover:border-slate-300/80 focus:border-blue-500 focus:bg-white';
const FORM_TEXTAREA_CLASS =
    'min-h-[82px] w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3.5 py-2.5 text-[12.5px] text-slate-800 placeholder:text-slate-400 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none';
const FORM_LABEL_CLASS = 'mb-1.5 block text-[12px] font-semibold text-slate-700';

function ProgressRing({ done, total }: { done: number; total: number }) {
    const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
    const r = 9;
    const circ = 2 * Math.PI * r;
    const dashOffset = circ - (pct / 100) * circ;
    return (
        <svg className="h-6 w-6 -rotate-90" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r={r} fill="none" stroke="#E2E8F0" strokeWidth="2.5" />
            <circle
                cx="12"
                cy="12"
                r={r}
                fill="none"
                stroke="#10B981"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300"
            />
        </svg>
    );
}

function formatShortSlashDate(iso: string): string {
    if (!iso) {
        return '';
    }
    const parts = iso.split('-');
    if (parts.length !== 3) {
        return iso;
    }
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function ProjectDebtsTab({
    projectId,
    projectCode = '',
    projectName = '',
    projects,
    clientReceivables = [],
    subtitle,
    backLabel,
    todayIso,
    clientReceivable,
    debts,
    suppliers,
    accounts = [],
    onBackToHub,
    onOpenPayDebt,
}: ProjectDebtsTabProps) {
    const isMultiProject = Array.isArray(projects);
    const [projectFilter, setProjectFilter] = useState<string>('all');
    const [subTab, setSubTab] = useState<'payable' | 'receivable' | 'history'>('payable');
    const [categoryFilter, setCategoryFilter] = useState<string>('all');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [historyTypeFilter, setHistoryTypeFilter] = useState<'all' | 'payable' | 'receivable'>('all');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [draftFrom, setDraftFrom] = useState('');
    const [draftTo, setDraftTo] = useState('');
    const [datePopoverOpen, setDatePopoverOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [perPage, setPerPage] = useState(10);
    const [page, setPage] = useState(1);

    // Modals & floating row dropdown
    const [detailDebtId, setDetailDebtId] = useState<number | null>(null);
    const [detailReceivableProjectId, setDetailReceivableProjectId] = useState<number | null>(null);
    const [detailSubTab, setDetailSubTab] = useState<'items' | 'payments'>('items');
    const [createModal, setCreateModal] = useState(false);
    const [payDebtId, setPayDebtId] = useState<number | null>(null);
    const [payReceivableProjectId, setPayReceivableProjectId] = useState<number | null>(null);
    const [openMenu, setOpenMenu] = useState<{
        kind: 'debt' | 'receivable';
        id: number;
        top: number;
        left: number;
    } | null>(null);

    const proofInputRef = useRef<HTMLInputElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const datePopoverRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!openMenu) {
            return;
        }
        const handleClickOutside = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setOpenMenu(null);
            }
        };
        const handleScrollOrResize = () => setOpenMenu(null);
        document.addEventListener('mousedown', handleClickOutside);
        window.addEventListener('scroll', handleScrollOrResize, true);
        window.addEventListener('resize', handleScrollOrResize);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            window.removeEventListener('scroll', handleScrollOrResize, true);
            window.removeEventListener('resize', handleScrollOrResize);
        };
    }, [openMenu]);

    useEffect(() => {
        if (!datePopoverOpen) {
            return;
        }
        const handleClickOutside = (e: MouseEvent) => {
            if (datePopoverRef.current && !datePopoverRef.current.contains(e.target as Node)) {
                setDatePopoverOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [datePopoverOpen]);

    const detailDebt = useMemo(
        () => debts.find((d) => d.id === detailDebtId) ?? null,
        [debts, detailDebtId],
    );
    const detailReceivable = useMemo(
        () => clientReceivables.find((r) => r.project_id === detailReceivableProjectId) ?? null,
        [clientReceivables, detailReceivableProjectId],
    );
    const payDebt = useMemo(
        () => debts.find((d) => d.id === payDebtId) ?? null,
        [debts, payDebtId],
    );
    const payReceivable = useMemo(
        () => clientReceivables.find((r) => r.project_id === payReceivableProjectId) ?? null,
        [clientReceivables, payReceivableProjectId],
    );

    const [rcvPayDate, setRcvPayDate] = useState(todayIso);
    const [rcvTermId, setRcvTermId] = useState('');
    const [rcvAmount, setRcvAmount] = useState(0);
    const [rcvAccountId, setRcvAccountId] = useState('');
    const [rcvNotes, setRcvNotes] = useState('');
    const [rcvSubmitting, setRcvSubmitting] = useState(false);

    const createForm = useForm({
        project_id: projectId ? String(projectId) : '',
        direction: 'payable' as 'payable' | 'receivable',
        category: 'pinjaman' as 'supplier' | 'subkon' | 'sewa_alat' | 'pinjaman' | 'lainnya',
        record_mode: 'cash_in' as 'cash_in' | 'opening',
        account_id: '',
        supplier_id: '',
        counterparty_name: '',
        reference_number: '',
        transaction_date: todayIso,
        due_date: '',
        total_amount: 0,
        notes: '',
    });

    const payForm = useForm<{
        term_label: string;
        account_id: string;
        payment_date: string;
        amount: number;
        notes: string;
        proof: File | null;
    }>({
        term_label: '',
        account_id: '',
        payment_date: todayIso,
        amount: 0,
        notes: '',
        proof: null,
    });

    const scopedDebts = useMemo(() => {
        if (!isMultiProject || projectFilter === 'all') {
            return debts;
        }
        if (projectFilter === 'office') {
            return debts.filter((d) => d.project_id === null || d.project_id === undefined);
        }
        return debts.filter((d) => String(d.project_id) === projectFilter);
    }, [debts, isMultiProject, projectFilter]);

    const scopedClientReceivables = useMemo(() => {
        if (!isMultiProject) {
            return clientReceivables;
        }
        if (projectFilter === 'office') {
            return [] as ClientReceivableDocument[];
        }
        if (projectFilter === 'all') {
            return clientReceivables;
        }
        return clientReceivables.filter((r) => String(r.project_id) === projectFilter);
    }, [clientReceivables, isMultiProject, projectFilter]);

    const scopedClientReceivableRows = useMemo(() => {
        if (!isMultiProject) {
            return [] as DebtProjectOption[];
        }
        if (projectFilter === 'office') {
            return [] as DebtProjectOption[];
        }
        return projects.filter((pr) => {
            if (pr.client_receivable <= 0) {
                return false;
            }
            if (projectFilter !== 'all' && String(pr.id) !== projectFilter) {
                return false;
            }
            return true;
        });
    }, [isMultiProject, projects, projectFilter]);

    const activeClientReceivableTotal = useMemo(() => {
        if (scopedClientReceivables.length > 0 || clientReceivables.length > 0) {
            return scopedClientReceivables.reduce((sum, r) => sum + r.remaining_amount, 0);
        }
        if (!isMultiProject) {
            return clientReceivable;
        }
        return scopedClientReceivableRows.reduce((sum, pr) => sum + pr.client_receivable, 0);
    }, [scopedClientReceivables, clientReceivables.length, isMultiProject, clientReceivable, scopedClientReceivableRows]);

    const selectedProjectOption = useMemo(() => {
        if (!isMultiProject || projectFilter === 'all' || projectFilter === 'office') {
            return null;
        }
        return projects.find((pr) => String(pr.id) === projectFilter) ?? null;
    }, [isMultiProject, projects, projectFilter]);

    const activeScopeBadge = isMultiProject
        ? projectFilter === 'all'
            ? 'Semua Proyek'
            : projectFilter === 'office'
              ? 'Kantor (Umum)'
              : selectedProjectOption
                ? `${selectedProjectOption.code} · ${selectedProjectOption.name}`
                : 'Proyek'
        : projectName;

    const summary = useMemo(() => {
        const openPayables = scopedDebts.filter((d) => d.direction === 'payable' && d.remaining_amount > 0);
        const openReceivables = scopedDebts.filter((d) => d.direction === 'receivable' && d.remaining_amount > 0);
        const totalPayables = openPayables.reduce((s, d) => s + d.remaining_amount, 0);
        const otherReceivables = openReceivables.reduce((s, d) => s + d.remaining_amount, 0);
        const totalReceivables = activeClientReceivableTotal + otherReceivables;
        const dueSoonCount = openPayables.filter(
            (d) => d.is_overdue || (d.days_until_due !== null && d.days_until_due !== undefined && d.days_until_due <= 7),
        ).length;

        const sewaAlat = openPayables
            .filter((d) => d.category === 'sewa_alat')
            .reduce((s, d) => s + d.remaining_amount, 0);
        const subkon = openPayables
            .filter((d) => d.category === 'subkon')
            .reduce((s, d) => s + d.remaining_amount, 0);
        const supplier = openPayables
            .filter((d) => d.category === 'supplier')
            .reduce((s, d) => s + d.remaining_amount, 0);
        const pinjaman = openPayables
            .filter((d) => d.category === 'pinjaman' || d.category === 'lainnya')
            .reduce((s, d) => s + d.remaining_amount, 0);

        return {
            payableCount: openPayables.length,
            receivableCount:
                openReceivables.length +
                (clientReceivables.length > 0
                    ? scopedClientReceivables.filter((r) => r.remaining_amount > 0).length
                    : isMultiProject
                      ? scopedClientReceivableRows.length
                      : clientReceivable > 0
                        ? 1
                        : 0),
            totalPayables,
            totalReceivables,
            netDiff: totalReceivables - totalPayables,
            dueSoonCount,
            sewaAlat,
            subkon,
            supplier,
            pinjaman,
        };
    }, [scopedDebts, activeClientReceivableTotal, clientReceivables.length, scopedClientReceivables, isMultiProject, scopedClientReceivableRows.length, clientReceivable]);

    const filteredReceivableDocs = useMemo(() => {
        const q = search.trim().toLowerCase();
        return scopedClientReceivables.filter((doc) => {
            if (statusFilter !== 'all' && doc.status !== statusFilter) {
                return false;
            }
            if (categoryFilter !== 'all') {
                return false;
            }
            if (q) {
                const hay = `${doc.invoice_ref} ${doc.project_code} ${doc.project_name} ${doc.client_name}`.toLowerCase();
                if (!hay.includes(q)) {
                    return false;
                }
            }
            return true;
        });
    }, [scopedClientReceivables, statusFilter, categoryFilter, search]);

    const filteredRows = useMemo(() => {
        const q = search.trim().toLowerCase();
        return scopedDebts.filter((d) => {
            if (subTab === 'payable' && d.direction !== 'payable') return false;
            if (subTab === 'receivable' && d.direction !== 'receivable') return false;
            if (subTab === 'history' && d.paid_amount <= 0) return false;
            if (categoryFilter !== 'all') {
                if (categoryFilter === 'pinjaman') {
                    if (d.category !== 'pinjaman' && d.category !== 'lainnya') return false;
                } else if (d.category !== categoryFilter) {
                    return false;
                }
            }
            if (statusFilter !== 'all' && d.status !== statusFilter) return false;
            if (q) {
                const hay = `${d.ref_no} ${d.counterparty_name} ${d.project_code ?? ''} ${d.project_name ?? ''} ${d.project_label ?? ''} ${d.notes ?? ''} ${d.reference_number ?? ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [scopedDebts, subTab, categoryFilter, statusFilter, search]);

    interface UnifiedHistoryRow {
        key: string;
        kind: 'debt' | 'receivable';
        id: number;
        ref_no: string;
        source_label: string;
        sub_caption: string;
        partner_name: string;
        project_id: number | null;
        project_code: string;
        project_name: string;
        description: string;
        date_iso: string;
        date_slash: string;
        direction: 'payable' | 'receivable';
        total_paid: number;
        debt?: ProjectDebtRow;
        receivable?: ClientReceivableDocument;
    }

    const historyRows = useMemo(() => {
        const q = search.trim().toLowerCase();
        const combined: UnifiedHistoryRow[] = [];

        for (const d of scopedDebts) {
            if (d.paid_amount <= 0) {
                continue;
            }
            const sourceLabel = d.source_type
                ? SOURCE_LABELS[d.source_type] ?? d.source_type
                : DEBT_CATEGORY_LABELS[d.category] ?? 'Manual';
            combined.push({
                key: `debt-${d.id}`,
                kind: 'debt',
                id: d.id,
                ref_no: d.ref_no,
                source_label: sourceLabel,
                sub_caption: sourceLabel.toUpperCase(),
                partner_name: d.counterparty_name,
                project_id: d.project_id ?? projectId ?? null,
                project_code: d.project_code ?? projectCode ?? 'Kantor',
                project_name: d.project_name ?? projectName ?? 'Kantor (Umum)',
                description: d.notes || DEBT_CATEGORY_LABELS[d.category] || '-',
                date_iso: d.transaction_date || '',
                date_slash: d.transaction_date_slash || formatShortSlashDate(d.transaction_date || ''),
                direction: d.direction,
                total_paid: d.paid_amount,
                debt: d,
            });
        }

        for (const doc of scopedClientReceivables) {
            if (doc.paid_amount <= 0) {
                continue;
            }
            combined.push({
                key: `rcv-${doc.project_id}`,
                kind: 'receivable',
                id: doc.project_id,
                ref_no: doc.invoice_ref,
                source_label: 'Proyek',
                sub_caption: 'PROJECT',
                partner_name: doc.client_name,
                project_id: doc.project_id,
                project_code: doc.project_code,
                project_name: doc.project_name,
                description: `Nilai proyek ${doc.project_name}`,
                date_iso: doc.transaction_date || '',
                date_slash: doc.transaction_date_slash || formatShortSlashDate(doc.transaction_date || ''),
                direction: 'receivable',
                total_paid: doc.paid_amount,
                receivable: doc,
            });
        }

        return combined
            .filter((row) => {
                if (historyTypeFilter !== 'all' && row.direction !== historyTypeFilter) {
                    return false;
                }
                if (dateFrom && row.date_iso && row.date_iso < dateFrom) {
                    return false;
                }
                if (dateTo && row.date_iso && row.date_iso > dateTo) {
                    return false;
                }
                if (q) {
                    const hay = `${row.ref_no} ${row.source_label} ${row.partner_name} ${row.project_code} ${row.project_name} ${row.description}`.toLowerCase();
                    if (!hay.includes(q)) {
                        return false;
                    }
                }
                return true;
            })
            .sort((a, b) => (b.date_iso || '').localeCompare(a.date_iso || ''));
    }, [scopedDebts, scopedClientReceivables, historyTypeFilter, dateFrom, dateTo, search, projectId, projectCode, projectName]);

    const activeTotalItems = subTab === 'history' ? historyRows.length : filteredRows.length + (subTab === 'receivable' ? filteredReceivableDocs.length : 0);
    const totalPages = Math.max(1, Math.ceil((subTab === 'history' ? historyRows.length : filteredRows.length) / perPage));
    const currentPage = Math.min(page, totalPages);
    const pagedRows = filteredRows.slice((currentPage - 1) * perPage, currentPage * perPage);
    const pagedHistoryRows = historyRows.slice((currentPage - 1) * perPage, currentPage * perPage);
    const activeDisplayedCount =
        subTab === 'history'
            ? pagedHistoryRows.length
            : pagedRows.length + (subTab === 'receivable' ? filteredReceivableDocs.length : 0);

    const openPayReceivableModal = (doc: ClientReceivableDocument) => {
        const firstUnpaid = doc.terms.find((t) => t.remaining_amount > 0) ?? doc.terms[0] ?? null;
        setRcvPayDate(todayIso);
        setRcvTermId(firstUnpaid ? String(firstUnpaid.id) : '');
        setRcvAmount(0);
        setRcvAccountId('');
        setRcvNotes('');
        setPayReceivableProjectId(doc.project_id);
    };

    const submitReceivablePayment = (e: React.FormEvent) => {
        e.preventDefault();
        if (!payReceivable || !rcvTermId || !rcvAccountId || rcvAmount <= 0 || !rcvPayDate || rcvSubmitting) {
            return;
        }
        setRcvSubmitting(true);
        router.post(
            route('construction.projects.payments.store', payReceivable.project_id),
            {
                term_id: rcvTermId,
                account_id: rcvAccountId,
                payment_date: rcvPayDate,
                amount: rcvAmount,
                notes: rcvNotes,
            },
            {
                preserveScroll: true,
                onSuccess: () => setPayReceivableProjectId(null),
                onFinish: () => setRcvSubmitting(false),
            },
        );
    };

    const toggleRowMenu = (kind: 'debt' | 'receivable', id: number, trigger: HTMLButtonElement) => {
        if (openMenu && openMenu.kind === kind && openMenu.id === id) {
            setOpenMenu(null);
            return;
        }
        const rect = trigger.getBoundingClientRect();
        const menuWidth = 186;
        const menuHeight = 140;
        const spaceBelow = window.innerHeight - rect.bottom;
        const top = spaceBelow < menuHeight + 12 ? Math.max(12, rect.top - menuHeight - 6) : rect.bottom + 6;
        const left = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth));
        setOpenMenu({ kind, id, top, left });
    };

    const toggleCategory = (cat: string) => {
        setSubTab('payable');
        setPage(1);
        setCategoryFilter((prev) => (prev === cat ? 'all' : cat));
    };

    const openCreateModal = () => {
        const defaultProjectId = isMultiProject
            ? projectFilter !== 'all' && projectFilter !== 'office'
                ? projectFilter
                : ''
            : projectId
              ? String(projectId)
              : '';
        createForm.setData({
            project_id: defaultProjectId,
            direction: subTab === 'receivable' ? 'receivable' : 'payable',
            category: subTab === 'receivable' ? 'lainnya' : 'pinjaman',
            record_mode: subTab === 'receivable' ? 'opening' : 'cash_in',
            account_id: accounts[0]?.id ? String(accounts[0].id) : '',
            supplier_id: '',
            counterparty_name: '',
            reference_number: '',
            transaction_date: todayIso,
            due_date: '',
            total_amount: 0,
            notes: '',
        });
        setCreateModal(true);
    };

    const openPayModal = (d: ProjectDebtRow) => {
        if (onOpenPayDebt) {
            onOpenPayDebt(d);
            return;
        }
        payForm.setData({
            term_label: '',
            account_id: '',
            payment_date: todayIso,
            amount: 0,
            notes: '',
            proof: null,
        });
        setPayDebtId(d.id);
    };

    const submitCreate = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post(route('construction.debts.store'), {
            preserveScroll: true,
            onSuccess: () => {
                setCreateModal(false);
                createForm.reset('supplier_id', 'counterparty_name', 'reference_number', 'due_date', 'total_amount', 'notes');
            },
        });
    };

    const submitPay = (e: React.FormEvent) => {
        e.preventDefault();
        if (!payDebt) return;
        const mergedNotes = [payForm.data.term_label, payForm.data.notes].filter((s) => s.trim() !== '').join(' · ');
        payForm.transform((data) => ({
            account_id: data.account_id,
            payment_date: data.payment_date,
            amount: data.amount,
            notes: mergedNotes,
            proof: data.proof,
        }));
        payForm.post(route('construction.debts.pay', payDebt.id), {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                setPayDebtId(null);
                payForm.reset();
            },
        });
    };

    // Create form required progress metrics
    const infoMissing =
        (createForm.data.counterparty_name.trim() ? 0 : 1);
    const infoFilled = 3 + (createForm.data.counterparty_name.trim() ? 1 : 0);
    const finNeedsAccount = createForm.data.direction === 'payable' && createForm.data.record_mode === 'cash_in';
    const finTotal = finNeedsAccount ? 4 : 3;
    const finFilled =
        (createForm.data.total_amount > 0 ? 1 : 0) +
        (createForm.data.transaction_date ? 1 : 0) +
        (createForm.data.due_date ? 1 : 0) +
        (finNeedsAccount && createForm.data.account_id ? 1 : 0);
    const finMissing = finTotal - finFilled;
    const createTotalReq = 4 + finTotal;
    const safeCreateFilled = Math.max(0, Math.min(createTotalReq, infoFilled + finFilled));

    // Pay form required progress metrics
    const payFilledReq =
        (payForm.data.payment_date ? 1 : 0) +
        (payForm.data.account_id ? 1 : 0) +
        (payForm.data.amount > 0 ? 1 : 0);
    const payMissingReq = 3 - payFilledReq;

    const cardTitle =
        subTab === 'payable'
            ? 'Daftar Kewajiban Hutang'
            : subTab === 'receivable'
              ? 'Daftar Piutang Proyek'
              : 'Arsip Pembayaran & Pelunasan';

    const dateRangeLabel =
        dateFrom && dateTo
            ? `${formatShortSlashDate(dateFrom)} – ${formatShortSlashDate(dateTo)}`
            : dateFrom
              ? `Dari ${formatShortSlashDate(dateFrom)}`
              : dateTo
                ? `Sampai ${formatShortSlashDate(dateTo)}`
                : 'Pilih rentang...';

    const hasDateRange = Boolean(dateFrom || dateTo);

    const activeMenuDebt =
        openMenu?.kind === 'debt' ? debts.find((d) => d.id === openMenu.id) ?? null : null;
    const activeMenuReceivable =
        openMenu?.kind === 'receivable'
            ? clientReceivables.find((r) => r.project_id === openMenu.id) ?? null
            : null;

    const rcvFilledReq =
        (rcvPayDate ? 1 : 0) +
        (rcvTermId ? 1 : 0) +
        (rcvAmount > 0 ? 1 : 0) +
        (rcvAccountId ? 1 : 0);
    const rcvMissingReq = 4 - rcvFilledReq;

    return (
        <div className="space-y-5">
            {/* Holsite Clean Top Header */}
            <div className="flex items-start gap-3">
                <button
                    type="button"
                    onClick={onBackToHub}
                    aria-label={backLabel ?? 'Kembali ke Menu Proyek'}
                    className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                >
                    <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                        Hutang &amp; Piutang
                    </h1>
                    <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                        {subtitle ?? 'Hutang supplier, tagihan klien, dan kasbon pekerja.'}
                    </p>
                </div>
            </div>

            {/* Row 1: 4 Gradient KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <Receipt className="h-3.5 w-3.5" />
                            </span>
                            Total Hutang
                        </div>
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                            <TrendingDown className="h-2.5 w-2.5" />
                            {summary.payableCount}
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {formatRp(summary.totalPayables)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Total kewajiban yang belum dibayar</p>
                </div>

                <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <Wallet className="h-3.5 w-3.5" />
                            </span>
                            Total Piutang
                        </div>
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <TrendingUp className="h-2.5 w-2.5" />
                            {summary.receivableCount}
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {formatRp(summary.totalReceivables)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Total tagihan yang belum diterima</p>
                </div>

                <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <Scale className="h-3.5 w-3.5" />
                            </span>
                            Selisih
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full border border-sky-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                            <Info className="h-2.5 w-2.5" />
                            Net
                        </span>
                    </div>
                    <p className={cn('font-num mt-3 text-[22px] font-bold tracking-tight', summary.netDiff < 0 ? 'text-rose-700' : 'text-slate-900')}>
                        {formatRp(summary.netDiff)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Selisih piutang terhadap hutang</p>
                </div>

                <div className="rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                                <CalendarClock className="h-3.5 w-3.5" />
                            </span>
                            Jatuh Tempo
                        </div>
                        <span
                            className={cn(
                                'inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                                summary.dueSoonCount === 0
                                    ? 'border-emerald-200/80 bg-white/85 text-emerald-700'
                                    : 'border-rose-300 bg-white/85 text-rose-700',
                            )}
                        >
                            {summary.dueSoonCount === 0 ? 'Aman' : 'Perhatian'}
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {summary.dueSoonCount}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Transaksi jatuh tempo dalam 7 hari</p>
                </div>
            </div>

            {/* Row 2: 4 Compact Category Mini Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                    { key: 'sewa_alat', label: 'HUTANG SEWA ALAT', amount: summary.sewaAlat, sub: 'Belum dibayar', subClass: 'text-rose-500', icon: Wrench, iconClass: 'text-amber-600' },
                    { key: 'subkon', label: 'HUTANG SUBKONTRAKTOR', amount: summary.subkon, sub: 'Belum dibayar', subClass: 'text-rose-500', icon: Handshake, iconClass: 'text-rose-500' },
                    { key: 'supplier', label: 'HUTANG SUPPLIER', amount: summary.supplier, sub: 'Belum dibayar', subClass: 'text-rose-500', icon: FileSpreadsheet, iconClass: 'text-orange-500' },
                    { key: 'pinjaman', label: 'CICILAN/PINJAMAN', amount: summary.pinjaman, sub: 'Sisa cicilan aktif', subClass: 'text-sky-600', icon: Landmark, iconClass: 'text-sky-600' },
                ].map((c) => {
                    const Icon = c.icon;
                    const active = categoryFilter === c.key;
                    return (
                        <button
                            key={c.key}
                            type="button"
                            onClick={() => toggleCategory(c.key)}
                            className={cn(
                                'rounded-2xl border bg-white px-4 py-3.5 text-left shadow-xs transition hover:border-blue-300',
                                active ? 'border-blue-400 ring-2 ring-blue-100' : 'border-slate-200/80',
                            )}
                        >
                            <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                <Icon className={cn('h-3.5 w-3.5', c.iconClass)} />
                                {c.label}
                            </div>
                            <p className="font-num mt-1.5 text-sm font-bold text-slate-900">
                                {formatRp(c.amount)}
                            </p>
                            <p className={cn('mt-0.5 text-[10.5px] font-medium', c.subClass)}>{c.sub}</p>
                        </button>
                    );
                })}
            </div>

            {/* Sub-Tabs & + Catat Hutang */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                    {(
                        [
                            { id: 'payable' as const, label: 'Hutang' },
                            { id: 'receivable' as const, label: 'Piutang' },
                            { id: 'history' as const, label: 'Riwayat' },
                        ]
                    ).map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                                setSubTab(t.id);
                                setPage(1);
                            }}
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                subTab === t.id
                                    ? 'bg-white text-blue-600 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                >
                    <Plus className="h-3.5 w-3.5" />
                    {subTab === 'receivable'
                        ? 'Catat Piutang'
                        : isMultiProject
                          ? 'Catat Hutang / Piutang'
                          : 'Catat Hutang'}
                </button>
            </div>

            {/* Main Table Card */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                            <Receipt className="h-4 w-4" />
                        </span>
                        <h2 className="text-sm font-bold text-slate-900">{cardTitle}</h2>
                        <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                            {activeScopeBadge}
                        </span>
                        {categoryFilter !== 'all' && (
                            <button
                                type="button"
                                onClick={() => setCategoryFilter('all')}
                                className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-blue-700 hover:bg-blue-100"
                            >
                                {DEBT_CATEGORY_LABELS[categoryFilter] ?? categoryFilter}
                                <X className="h-3 w-3" />
                            </button>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {isMultiProject && (
                            <div className="relative">
                                <select
                                    value={projectFilter}
                                    onChange={(e) => {
                                        setProjectFilter(e.target.value);
                                        setPage(1);
                                    }}
                                    aria-label="Filter proyek"
                                    className="h-9 max-w-[220px] appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                >
                                    <option value="all">Semua Proyek</option>
                                    <option value="office">Kantor (Umum)</option>
                                    {projects.map((pr) => (
                                        <option key={pr.id} value={String(pr.id)}>
                                            {pr.code} · {pr.name}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            </div>
                        )}
                        {subTab === 'history' ? (
                            <>
                                <div className="relative">
                                    <select
                                        value={historyTypeFilter}
                                        onChange={(e) => {
                                            setHistoryTypeFilter(e.target.value as 'all' | 'payable' | 'receivable');
                                            setPage(1);
                                        }}
                                        aria-label="Filter jenis riwayat"
                                        className="h-9 appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                    >
                                        <option value="all">Semua</option>
                                        <option value="payable">Hutang</option>
                                        <option value="receivable">Piutang</option>
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                </div>
                                <div ref={datePopoverRef} className="relative">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setDraftFrom(dateFrom);
                                            setDraftTo(dateTo);
                                            setDatePopoverOpen((o) => !o);
                                        }}
                                        className={cn(
                                            'inline-flex h-9 items-center gap-2 rounded-[8px] border px-3 text-xs font-medium transition',
                                            hasDateRange
                                                ? 'border-blue-200 bg-blue-50/60 text-blue-700'
                                                : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300 hover:bg-white hover:text-slate-700',
                                        )}
                                    >
                                        <span className="truncate">{dateRangeLabel}</span>
                                        <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                    </button>
                                    {datePopoverOpen && (
                                        <div className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                                            <div className="mb-3 flex items-center justify-between">
                                                <p className="text-xs font-bold text-slate-900">Rentang Tanggal</p>
                                                <button
                                                    type="button"
                                                    onClick={() => setDatePopoverOpen(false)}
                                                    className="rounded-md p-0.5 text-slate-400 hover:text-slate-700"
                                                >
                                                    <X className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                            <div className="space-y-3">
                                                <div>
                                                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Dari</label>
                                                    <ConstructionDatePicker
                                                        value={draftFrom}
                                                        onChange={setDraftFrom}
                                                        className="h-9 w-full rounded-[8px] border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Sampai</label>
                                                    <ConstructionDatePicker
                                                        value={draftTo}
                                                        onChange={setDraftTo}
                                                        className="h-9 w-full rounded-[8px] border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800"
                                                    />
                                                </div>
                                            </div>
                                            <div className="mt-4 flex items-center justify-between gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setDateFrom('');
                                                        setDateTo('');
                                                        setDraftFrom('');
                                                        setDraftTo('');
                                                        setPage(1);
                                                        setDatePopoverOpen(false);
                                                    }}
                                                    className="h-8 rounded-[8px] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                                >
                                                    Reset
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setDateFrom(draftFrom);
                                                        setDateTo(draftTo);
                                                        setPage(1);
                                                        setDatePopoverOpen(false);
                                                    }}
                                                    className="h-8 rounded-[8px] bg-[#0F4CB8] px-3.5 text-xs font-semibold text-white hover:bg-[#0D419F]"
                                                >
                                                    Terapkan
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </>
                        ) : (
                            <div className="relative">
                                <select
                                    value={statusFilter}
                                    onChange={(e) => {
                                        setStatusFilter(e.target.value);
                                        setPage(1);
                                    }}
                                    aria-label="Filter status hutang"
                                    className="h-9 appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                >
                                    <option value="all">Semua</option>
                                    <option value="unpaid">Unpaid</option>
                                    <option value="partial">Partial</option>
                                    <option value="paid">Paid</option>
                                </select>
                                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            </div>
                        )}
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setPage(1);
                                }}
                                placeholder="Cari mitra, dokumen..."
                                className="h-9 w-56 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            />
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    {subTab === 'history' ? (
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">No. Sistem / Ref</th>
                                    <th className="px-4 py-3">Sumber</th>
                                    <th className="px-4 py-3">Mitra / Partner</th>
                                    {isMultiProject && <th className="px-4 py-3">Proyek</th>}
                                    <th className="px-4 py-3">Keterangan</th>
                                    <th className="px-4 py-3">Tanggal</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Total Terbayar</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {pagedHistoryRows.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={isMultiProject ? 9 : 8}
                                            className="px-5 py-12 text-center text-slate-400"
                                        >
                                            Belum ada riwayat pembayaran atau pelunasan sesuai filter.
                                        </td>
                                    </tr>
                                ) : (
                                    pagedHistoryRows.map((row) => (
                                        <tr key={row.key} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3.5 whitespace-nowrap">
                                                <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#12203B]">
                                                    {row.ref_no}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700">
                                                    {row.source_label}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 font-semibold text-slate-900">
                                                {row.partner_name}
                                            </td>
                                            {isMultiProject && (
                                                <td className="px-4 py-3.5 whitespace-nowrap">
                                                    {row.project_id ? (
                                                        <Link
                                                            href={route('construction.projects.show', row.project_id)}
                                                            title={row.project_name}
                                                            className="inline-block rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700"
                                                        >
                                                            {row.project_code}
                                                        </Link>
                                                    ) : (
                                                        <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                                                            Kantor
                                                        </span>
                                                    )}
                                                </td>
                                            )}
                                            <td className="max-w-[260px] px-4 py-3.5">
                                                <p className="truncate font-medium text-slate-800">{row.description}</p>
                                                <p className="mt-0.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                                                    {row.sub_caption}
                                                </p>
                                            </td>
                                            <td className="font-num px-4 py-3.5 whitespace-nowrap text-slate-700">
                                                {row.date_slash || '—'}
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <span
                                                    className={cn(
                                                        'inline-flex rounded-md px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase',
                                                        row.direction === 'receivable'
                                                            ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80'
                                                            : 'bg-rose-50 text-rose-600 ring-1 ring-rose-200/80',
                                                    )}
                                                >
                                                    {row.direction === 'receivable' ? 'PIUTANG' : 'HUTANG'}
                                                </span>
                                            </td>
                                            <td className="font-num px-4 py-3.5 text-right font-bold whitespace-nowrap text-slate-900">
                                                {formatRp(row.total_paid)}
                                            </td>
                                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center justify-end gap-1.5">
                                                    <button
                                                        type="button"
                                                        title="Lihat Rincian Dokumen"
                                                        onClick={() => {
                                                            setDetailSubTab('items');
                                                            if (row.kind === 'receivable') {
                                                                setDetailDebtId(null);
                                                                setDetailReceivableProjectId(row.id);
                                                            } else {
                                                                setDetailReceivableProjectId(null);
                                                                setDetailDebtId(row.id);
                                                            }
                                                        }}
                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-blue-600"
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-label={`Menu aksi ${row.ref_no}`}
                                                        onClick={(e) => toggleRowMenu(row.kind, row.id, e.currentTarget)}
                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                                                    >
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    ) : (
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                            <tr>
                                <th className="px-5 py-3">No. Sistem / Ref</th>
                                {isMultiProject && <th className="px-4 py-3">Proyek</th>}
                                <th className="px-4 py-3">Sumber</th>
                                <th className="px-4 py-3">
                                    {subTab === 'receivable' ? 'Mitra / Partner' : 'Pemberi Hutang'}
                                </th>
                                <th className="px-4 py-3">Keterangan</th>
                                <th className="px-4 py-3">Jatuh Tempo</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">
                                    {subTab === 'receivable' ? 'Sisa Piutang' : 'Sisa Hutang'}
                                </th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {subTab === 'receivable' &&
                                filteredReceivableDocs.map((doc) => {
                                    const sm = PAYMENT_STATUS_META[doc.status] ?? PAYMENT_STATUS_META.unpaid;
                                    return (
                                        <tr key={`rcv-doc-${doc.project_id}`} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3 whitespace-nowrap">
                                                <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#12203B]">
                                                    {doc.invoice_ref}
                                                </span>
                                            </td>
                                            {isMultiProject && (
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <Link
                                                        href={route('construction.projects.show', doc.project_id)}
                                                        title={doc.project_name}
                                                        className="inline-block rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700"
                                                    >
                                                        {doc.project_code}
                                                    </Link>
                                                </td>
                                            )}
                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                                                    Proyek
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 font-semibold text-slate-900">
                                                {doc.client_name}
                                            </td>
                                            <td className="max-w-[240px] truncate px-4 py-3 text-slate-600">
                                                Nilai proyek {doc.project_name}
                                            </td>
                                            <td
                                                className={cn(
                                                    'font-num px-4 py-3 text-[11.5px] whitespace-nowrap',
                                                    doc.is_overdue ? 'font-bold text-rose-600' : 'text-slate-700',
                                                )}
                                            >
                                                <span className="inline-flex items-center gap-1">
                                                    {doc.is_overdue && <AlertTriangle className="h-3 w-3" />}
                                                    {doc.due_date_formatted || '—'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <span
                                                    className={cn(
                                                        'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                        sm.badgeClass,
                                                    )}
                                                >
                                                    {sm.label}
                                                </span>
                                            </td>
                                            <td className="font-num px-4 py-3 text-right font-bold whitespace-nowrap text-slate-900">
                                                {formatRp(doc.remaining_amount)}
                                            </td>
                                            <td className="px-5 py-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setDetailDebtId(null);
                                                            setDetailSubTab('items');
                                                            setDetailReceivableProjectId(doc.project_id);
                                                        }}
                                                        title="Lihat Rincian Dokumen"
                                                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:border-blue-300 hover:text-blue-600"
                                                    >
                                                        <Eye className="h-3.5 w-3.5" />
                                                    </button>
                                                    {doc.remaining_amount > 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openPayReceivableModal(doc)}
                                                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-700"
                                                        >
                                                            Bayar
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        aria-label={`Menu aksi ${doc.invoice_ref}`}
                                                        onClick={(e) => toggleRowMenu('receivable', doc.project_id, e.currentTarget)}
                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                                                    >
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            {subTab === 'receivable' && clientReceivables.length === 0 && !isMultiProject && clientReceivable > 0 && (
                                <tr className="bg-emerald-50/30">
                                    <td className="px-5 py-3">
                                        <span className="rounded-md border border-emerald-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700">
                                            TERMIN-KLIEN
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800">
                                            Termin Klien
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 font-semibold text-slate-900">Klien Proyek</td>
                                    <td className="px-4 py-3 text-slate-600">Sisa tagihan termin kontrak proyek</td>
                                    <td className="px-4 py-3 text-slate-500">—</td>
                                    <td className="px-4 py-3">
                                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-700">
                                            Partial
                                        </span>
                                    </td>
                                    <td className="font-num px-4 py-3 text-right font-bold text-emerald-700">
                                        {formatRp(clientReceivable)}
                                    </td>
                                    <td className="px-5 py-3 text-right text-[11px] text-slate-400">Via Pembayaran</td>
                                </tr>
                            )}
                            {pagedRows.length === 0 ? (
                                subTab === 'receivable' &&
                                (filteredReceivableDocs.length > 0 || (clientReceivables.length === 0 && !isMultiProject && clientReceivable > 0)) ? null : (
                                    <tr>
                                        <td
                                            colSpan={isMultiProject ? 9 : 8}
                                            className="px-5 py-12 text-center text-slate-400"
                                        >
                                            Tidak ada data hutang/piutang sesuai filter.
                                        </td>
                                    </tr>
                                )
                            ) : (
                                pagedRows.map((d) => {
                                    const sm = PAYMENT_STATUS_META[d.status] ?? PAYMENT_STATUS_META.unpaid;
                                    const sourceLabel = d.source_type
                                        ? SOURCE_LABELS[d.source_type] ?? d.source_type
                                        : DEBT_CATEGORY_LABELS[d.category] ?? 'Manual';
                                    const canDelete =
                                        (!d.source_type || d.source_type === 'manual') && d.paid_amount === 0;
                                    return (
                                        <tr key={d.id} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3">
                                                <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#12203B]">
                                                    {d.ref_no}
                                                </span>
                                            </td>
                                            {isMultiProject && (
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    {d.project_id ? (
                                                        <Link
                                                            href={route('construction.projects.show', d.project_id)}
                                                            title={d.project_name}
                                                            className="inline-block rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700"
                                                        >
                                                            {d.project_code}
                                                        </Link>
                                                    ) : (
                                                        <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                                                            Kantor
                                                        </span>
                                                    )}
                                                </td>
                                            )}
                                            <td className="px-4 py-3">
                                                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700">
                                                    {sourceLabel}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 font-semibold text-slate-900">
                                                {d.counterparty_name}
                                            </td>
                                            <td className="max-w-[240px] truncate px-4 py-3 text-slate-600">
                                                {d.notes || DEBT_CATEGORY_LABELS[d.category] || '—'}
                                            </td>
                                            <td
                                                className={cn(
                                                    'font-num px-4 py-3 text-[11.5px]',
                                                    d.is_overdue ? 'font-bold text-rose-600' : 'text-slate-700',
                                                )}
                                            >
                                                <span className="inline-flex items-center gap-1">
                                                    {d.is_overdue && <AlertTriangle className="h-3 w-3" />}
                                                    {d.due_date_formatted || '—'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={cn(
                                                        'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                        sm.badgeClass,
                                                    )}
                                                >
                                                    {sm.label}
                                                </span>
                                            </td>
                                            <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                {formatRp(d.remaining_amount)}
                                            </td>
                                            <td className="px-5 py-3 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setDetailReceivableProjectId(null);
                                                            setDetailSubTab('items');
                                                            setDetailDebtId(d.id);
                                                        }}
                                                        title="Lihat Rincian Dokumen"
                                                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:border-blue-300 hover:text-blue-600"
                                                    >
                                                        <Eye className="h-3.5 w-3.5" />
                                                    </button>
                                                    {d.remaining_amount > 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openPayModal(d)}
                                                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-700"
                                                        >
                                                            Bayar
                                                        </button>
                                                    )}
                                                    {canDelete && (
                                                        <button
                                                            type="button"
                                                            title="Hapus"
                                                            onClick={() => {
                                                                if (confirm(`Hapus catatan ${d.ref_no}?`)) {
                                                                    router.delete(route('construction.debts.destroy', d.id), {
                                                                        preserveScroll: true,
                                                                    });
                                                                }
                                                            }}
                                                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                    )}
                </div>

                {/* Pagination Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                    <div className="flex items-center gap-2.5">
                        <div className="relative">
                            <select
                                value={perPage}
                                onChange={(e) => {
                                    setPerPage(Number(e.target.value));
                                    setPage(1);
                                }}
                                aria-label="Baris per halaman"
                                className="h-8 appearance-none rounded-[8px] border border-slate-200 bg-white pl-2.5 pr-7 text-xs font-semibold text-slate-700"
                            >
                                <option value={10}>10</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                            </select>
                            <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                        </div>
                        <span>
                            Menampilkan {activeDisplayedCount} dari {activeTotalItems} data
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

            {/* ===================== MODAL 1: RINCIAN DOKUMEN FINANSIAL (Holsite 1:1) ===================== */}
            {detailDebt && (() => {
                const paidPct = detailDebt.total_amount > 0
                    ? Math.min(100, Math.round((detailDebt.paid_amount / detailDebt.total_amount) * 100))
                    : 0;
                const dueInfo =
                    detailDebt.days_until_due === null || detailDebt.days_until_due === undefined
                        ? 'Tidak ada jatuh tempo'
                        : detailDebt.remaining_amount <= 0
                          ? 'Sudah lunas'
                          : detailDebt.days_until_due < 0
                            ? `Lewat ${Math.abs(detailDebt.days_until_due)} hari`
                            : detailDebt.days_until_due === 0
                              ? 'Jatuh tempo hari ini'
                              : `Jatuh tempo ${detailDebt.days_until_due} hari lagi`;

                return (
                    <div
                        onClick={() => setDetailDebtId(null)}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
                        >
                            {/* Header */}
                            <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4">
                                <div className="flex items-center gap-3">
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                        <FileText className="h-4.5 w-4.5" />
                                    </span>
                                    <div>
                                        <h3 className="text-[17px] font-semibold tracking-tight text-slate-900">
                                            Rincian Dokumen Finansial
                                        </h3>
                                        <p className="text-[11.5px] text-slate-500">
                                            Arsip transaksi keuangan, rincian item pekerjaan, dan riwayat pembayaran dokumen ini.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setDetailDebtId(null)}
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-slate-400 transition hover:bg-white hover:text-slate-700"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            {/* Body */}
                            <div className="flex-1 space-y-3.5 overflow-y-auto px-6 pb-4">
                                {/* Card 1: Identitas Dokumen */}
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="mb-3.5 flex items-center gap-2 text-xs font-bold text-slate-800">
                                        <Receipt className="h-4 w-4 text-violet-500" />
                                        Identitas Dokumen
                                    </div>

                                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="flex items-center gap-3.5">
                                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-blue-600 ring-1 ring-sky-100">
                                                <Store className="h-5 w-5" />
                                            </span>
                                            <div>
                                                <p className="text-base font-bold text-slate-900">{detailDebt.counterparty_name}</p>
                                                <p className="mt-0.5 text-[11.5px] text-slate-500">
                                                    <span className="font-mono font-semibold text-slate-600">{detailDebt.ref_no}</span>
                                                    {' '}&middot;{' '}
                                                    {detailDebt.direction === 'receivable' ? 'Piutang' : 'Hutang'}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5 text-[11.5px] sm:min-w-[265px]">
                                            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5">
                                                <span className="text-slate-500">Total Nilai</span>
                                                <strong className="font-num text-slate-900">{formatRp(detailDebt.total_amount)}</strong>
                                            </div>
                                            <div className="grid grid-cols-2 gap-1.5">
                                                <div className="flex items-center justify-between rounded-lg bg-emerald-50/70 px-2.5 py-1.5">
                                                    <span className="text-[10.5px] text-slate-500">Terbayar</span>
                                                    <strong className="font-num text-[11px] text-emerald-700">{formatRp(detailDebt.paid_amount)}</strong>
                                                </div>
                                                <div className="flex items-center justify-between rounded-lg bg-amber-50/70 px-2.5 py-1.5">
                                                    <span className="text-[10.5px] text-slate-500">Sisa Tagihan</span>
                                                    <strong className="font-num text-[11px] text-amber-700">{formatRp(detailDebt.remaining_amount)}</strong>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Progress Bar */}
                                    <div className="mt-4 flex items-center gap-3">
                                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                                            <div
                                                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                                                style={{ width: `${paidPct}%` }}
                                            />
                                        </div>
                                        <span className="font-num text-[11.5px] font-bold text-slate-700">{paidPct}%</span>
                                    </div>

                                    {/* 3 Info Fields */}
                                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                                        <div>
                                            <p className="mb-1.5 text-[11px] font-semibold text-slate-600">Tanggal Jatuh Tempo</p>
                                            <div className="rounded-[8px] border border-slate-200/70 bg-[#EEF2F6] px-3.5 py-2.5 text-[12px] font-medium text-slate-800">
                                                {detailDebt.due_date_formatted || '-'}
                                            </div>
                                        </div>
                                        <div>
                                            <p className="mb-1.5 text-[11px] font-semibold text-slate-600">Proyek Terkait</p>
                                            <div className="truncate rounded-[8px] border border-slate-200/70 bg-[#EEF2F6] px-3.5 py-2.5 text-[12px] font-medium text-slate-800">
                                                {detailDebt.project_label || detailDebt.project_name || projectName || 'Kantor (Umum)'}
                                            </div>
                                        </div>
                                        <div>
                                            <p className="mb-1.5 text-[11px] font-semibold text-slate-600">Ref. Eksternal</p>
                                            <div className="truncate rounded-[8px] border border-slate-200/70 bg-[#EEF2F6] px-3.5 py-2.5 text-[12px] font-medium text-slate-800">
                                                {detailDebt.reference_number || '-'}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Card 2: Pill Tabs */}
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs font-semibold">
                                        <button
                                            type="button"
                                            onClick={() => setDetailSubTab('items')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition',
                                                detailSubTab === 'items'
                                                    ? 'bg-white text-blue-700 shadow-2xs ring-1 ring-blue-500/40'
                                                    : 'text-slate-600 hover:text-slate-900',
                                            )}
                                        >
                                            <Package className="h-3.5 w-3.5 text-orange-500" />
                                            Detail Kontrak &amp; Lingkup Kerja
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDetailSubTab('payments')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition',
                                                detailSubTab === 'payments'
                                                    ? 'bg-white text-blue-700 shadow-2xs ring-1 ring-blue-500/40'
                                                    : 'text-slate-600 hover:text-slate-900',
                                            )}
                                        >
                                            <Receipt className="h-3.5 w-3.5 text-emerald-600" />
                                            Riwayat Pembayaran
                                        </button>
                                    </div>

                                    {detailSubTab === 'items' ? (
                                        <div className="mt-4">
                                            {(detailDebt.source_items ?? []).length > 0 ? (
                                                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
                                                    {(detailDebt.source_items ?? []).map((it, idx) => (
                                                        <div key={idx} className="flex items-center justify-between px-4 py-2.5 text-xs">
                                                            <div>
                                                                <p className="font-semibold text-slate-900">{it.title}</p>
                                                                <p className="text-[10.5px] text-slate-500">{it.subtitle}</p>
                                                            </div>
                                                            <strong className="font-num text-slate-900">{formatRp(it.amount)}</strong>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-3.5 text-xs text-slate-500">
                                                    <Info className="h-4 w-4 shrink-0 text-slate-400" />
                                                    <span>{detailDebt.notes || 'Tidak ada rincian item untuk dokumen ini.'}</span>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200/80">
                                            <table className="w-full text-left text-xs">
                                                <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                                    <tr>
                                                        <th className="px-3.5 py-2.5">Tgl. Bayar</th>
                                                        <th className="px-3 py-2.5">Termin</th>
                                                        <th className="px-3 py-2.5 text-right">Nominal</th>
                                                        <th className="px-3 py-2.5">Rekening</th>
                                                        <th className="px-3 py-2.5 text-center">Bukti</th>
                                                        <th className="px-3 py-2.5 text-center">Aksi</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {(detailDebt.payments ?? []).length === 0 ? (
                                                        <tr>
                                                            <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                                                                Belum ada riwayat pembayaran.
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        (detailDebt.payments ?? []).map((p) => (
                                                            <tr key={p.id} className="hover:bg-slate-50/60">
                                                                <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-700">{p.payment_date}</td>
                                                                <td className="max-w-[120px] truncate px-3 py-2.5 text-slate-600">
                                                                    {p.notes || p.reference_number || 'Pelunasan / Cicilan'}
                                                                </td>
                                                                <td className="font-num px-3 py-2.5 text-right font-bold whitespace-nowrap text-slate-900">
                                                                    {formatRp(p.amount)}
                                                                </td>
                                                                <td className="max-w-[130px] truncate px-3 py-2.5 text-slate-600">
                                                                    {p.account_name || '-'}
                                                                </td>
                                                                <td className="px-3 py-2.5 text-center">
                                                                    {p.proof_url ? (
                                                                        <a
                                                                            href={p.proof_url}
                                                                            target="_blank"
                                                                            rel="noreferrer"
                                                                            title="Lihat bukti transfer"
                                                                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-blue-600 hover:bg-blue-50"
                                                                        >
                                                                            <Paperclip className="h-3.5 w-3.5" />
                                                                        </a>
                                                                    ) : (
                                                                        <span className="text-slate-300">—</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-2.5 text-center">
                                                                    <button
                                                                        type="button"
                                                                        title="Hapus pembayaran"
                                                                        onClick={() => {
                                                                            if (confirm(`Hapus pembayaran sebesar ${formatRp(p.amount)} tanggal ${p.payment_date}?`)) {
                                                                                const deleteUrl =
                                                                                    p.is_subcontract_payment && p.project_id && p.subcontract_id
                                                                                        ? route('construction.projects.subcontracts.payments.destroy', [
                                                                                              p.project_id,
                                                                                              p.subcontract_id,
                                                                                              p.id,
                                                                                          ])
                                                                                        : route('construction.debts.payments.destroy', [
                                                                                              detailDebt.id,
                                                                                              p.id,
                                                                                          ]);
                                                                                router.delete(deleteUrl, {
                                                                                    preserveScroll: true,
                                                                                });
                                                                            }
                                                                        }}
                                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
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

                            {/* Footer */}
                            <div className="mx-6 mt-1 mb-5 flex items-center justify-between gap-3 rounded-[12px] border border-slate-200/75 bg-white/85 px-4 py-2.5 shadow-2xs">
                                <span
                                    className={cn(
                                        'inline-flex items-center gap-1.5 rounded-[8px] border bg-[#EEF2F6]/70 px-3 py-1.5 text-[11px] font-medium',
                                        detailDebt.is_overdue && detailDebt.remaining_amount > 0
                                            ? 'border-rose-200 bg-rose-50/70 text-rose-600'
                                            : 'border-slate-200/70 text-slate-600',
                                    )}
                                >
                                    <CalendarClock className="h-3.5 w-3.5 text-sky-500" />
                                    {dueInfo}
                                </span>
                                <div className="flex items-center gap-2">
                                    {detailDebt.remaining_amount > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const target = detailDebt;
                                                setDetailDebtId(null);
                                                openPayModal(target);
                                            }}
                                            className="h-9 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm hover:brightness-105"
                                        >
                                            Bayar Sekarang
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setDetailDebtId(null)}
                                        className="h-9 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                                    >
                                        Tutup
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ===================== MODAL 2: CATAT HUTANG BARU (Holsite 1:1) ===================== */}
            {createModal && (
                <div
                    onClick={() => setCreateModal(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between px-6 pt-5 pb-4">
                            <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Wallet className="h-4.5 w-4.5" />
                                </span>
                                <h3 className="text-[17px] font-semibold tracking-tight text-slate-900">
                                    {createForm.data.direction === 'receivable' ? 'Catat Piutang Baru' : 'Catat Hutang Baru'}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCreateModal(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-[8px] text-slate-400 transition hover:bg-white hover:text-slate-700"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={submitCreate} className="flex min-h-0 flex-1 flex-col">
                            <div className="flex-1 space-y-3.5 overflow-y-auto px-6 pb-4 text-xs">
                                {/* Card 1: Informasi Kewajiban */}
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="mb-4 flex items-center justify-between">
                                        <span className="inline-flex items-center gap-2 text-[13px] font-bold text-slate-800">
                                            <Info className="h-4 w-4 text-violet-500" />
                                            Informasi Kewajiban
                                        </span>
                                        <span
                                            className={cn(
                                                'rounded-[6px] px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                infoMissing === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-violet-50 text-violet-700',
                                            )}
                                        >
                                            {infoMissing === 0 ? 'Lengkap' : `${infoMissing} wajib diisi`}
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        {isMultiProject && (
                                            <div className="sm:col-span-2">
                                                <label className={FORM_LABEL_CLASS}>
                                                    Arah Transaksi <span className="text-rose-500">*</span>
                                                </label>
                                                <div className="grid grid-cols-2 gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            createForm.setData((prev) => ({
                                                                ...prev,
                                                                direction: 'payable',
                                                                record_mode: 'cash_in',
                                                            }))
                                                        }
                                                        className={cn(
                                                            'h-9 rounded-[8px] border text-xs font-semibold transition',
                                                            createForm.data.direction === 'payable'
                                                                ? 'border-blue-500 bg-blue-50 text-blue-700'
                                                                : 'border-slate-200 bg-[#EEF2F6] text-slate-600 hover:bg-slate-100',
                                                        )}
                                                    >
                                                        Hutang (Kewajiban)
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            createForm.setData((prev) => ({
                                                                ...prev,
                                                                direction: 'receivable',
                                                                record_mode: 'opening',
                                                            }))
                                                        }
                                                        className={cn(
                                                            'h-9 rounded-[8px] border text-xs font-semibold transition',
                                                            createForm.data.direction === 'receivable'
                                                                ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                                                                : 'border-slate-200 bg-[#EEF2F6] text-slate-600 hover:bg-slate-100',
                                                        )}
                                                    >
                                                        Piutang (Tagihan)
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        <div>
                                            <label className={FORM_LABEL_CLASS}>
                                                Kategori / Jenis <span className="text-rose-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <select
                                                    value={createForm.data.category}
                                                    onChange={(e) => createForm.setData('category', e.target.value as 'supplier' | 'subkon' | 'sewa_alat' | 'pinjaman' | 'lainnya')}
                                                    className={FORM_SELECT_CLASS}
                                                >
                                                    <option value="pinjaman">Pinjaman Pihak Ke-3 / Perorangan</option>
                                                    <option value="supplier">Hutang Supplier</option>
                                                    <option value="subkon">Hutang Subkontraktor</option>
                                                    <option value="sewa_alat">Hutang Sewa Alat</option>
                                                    <option value="lainnya">Lainnya</option>
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>

                                        <div>
                                            <label className={FORM_LABEL_CLASS}>
                                                Jenis Pencatatan <span className="text-rose-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <select
                                                    value={createForm.data.record_mode}
                                                    onChange={(e) => createForm.setData('record_mode', e.target.value as 'cash_in' | 'opening')}
                                                    className={FORM_SELECT_CLASS}
                                                >
                                                    <option value="cash_in">Hutang baru — uang masuk ke rekening</option>
                                                    <option value="opening">Saldo awal / catatan kewajiban saja</option>
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>

                                        <div>
                                            <label className={FORM_LABEL_CLASS}>
                                                Proyek Terkait <span className="text-rose-500">*</span>
                                            </label>
                                            {isMultiProject ? (
                                                <div className="relative">
                                                    <select
                                                        value={createForm.data.project_id}
                                                        onChange={(e) => createForm.setData('project_id', e.target.value)}
                                                        className={FORM_SELECT_CLASS}
                                                    >
                                                        <option value="">Kantor (Umum)</option>
                                                        {projects.map((pr) => (
                                                            <option key={pr.id} value={String(pr.id)}>
                                                                {pr.code} — {pr.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                                </div>
                                            ) : (
                                                <input
                                                    type="text"
                                                    disabled
                                                    value={`${projectCode ? `${projectCode} — ` : ''}${projectName}`}
                                                    className={FORM_DISABLED_CLASS}
                                                />
                                            )}
                                        </div>

                                        <div>
                                            <label className={FORM_LABEL_CLASS}>
                                                Nama Pihak Pemberi Pinjaman <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                list="debt-suppliers-list"
                                                value={createForm.data.counterparty_name}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    const match = suppliers.find((s) => s.name === val);
                                                    createForm.setData((prev) => ({
                                                        ...prev,
                                                        counterparty_name: val,
                                                        supplier_id: match ? String(match.id) : '',
                                                    }));
                                                }}
                                                placeholder="Ketik nama lengkap lembaga atau perorangan..."
                                                className={FORM_CONTROL_CLASS}
                                            />
                                            <datalist id="debt-suppliers-list">
                                                {suppliers.map((s) => (
                                                    <option key={s.id} value={s.name} />
                                                ))}
                                            </datalist>
                                        </div>
                                    </div>

                                    <p className="mt-3 text-[11px] text-slate-400">
                                        Hutang ke supplier tercatat otomatis dari Pembelian dengan cara bayar Kredit / Hutang.
                                    </p>

                                    <div className="mt-3.5">
                                        <label className={FORM_LABEL_CLASS}>
                                            Nomor Referensi Toko / Eksternal (Opsional)
                                        </label>
                                        <input
                                            type="text"
                                            value={createForm.data.reference_number}
                                            onChange={(e) => createForm.setData('reference_number', e.target.value)}
                                            placeholder="Misal: Nomor Invoice Toko, Surat Jalan, dll."
                                            className={FORM_CONTROL_CLASS}
                                        />
                                    </div>
                                </div>

                                {/* Card 2: Detail Finansial */}
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="mb-4 flex items-center justify-between">
                                        <span className="inline-flex items-center gap-2 text-[13px] font-bold text-slate-800">
                                            <Receipt className="h-4 w-4 text-emerald-600" />
                                            Detail Finansial
                                        </span>
                                        <span className="rounded-[6px] bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                                            {finMissing === 0 ? 'Lengkap' : `${finMissing} wajib diisi`}
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                        <div>
                                            <label className={FORM_LABEL_CLASS}>
                                                Nominal <span className="text-rose-500">*</span>
                                            </label>
                                            <RupiahInput
                                                min={1}
                                                required
                                                value={createForm.data.total_amount}
                                                onValueChange={(val) => createForm.setData('total_amount', val)}
                                                className={cn(
                                                    FORM_CONTROL_CLASS,
                                                    'font-semibold',
                                                    createForm.data.total_amount === 0 ? 'text-slate-500' : 'text-slate-900',
                                                )}
                                            />
                                        </div>
                                        <div>
                                            <label className={FORM_LABEL_CLASS}>
                                                Tanggal Transaksi <span className="text-rose-500">*</span>
                                            </label>
                                            <ConstructionDatePicker
                                                required
                                                value={createForm.data.transaction_date}
                                                onChange={(val) => createForm.setData('transaction_date', val)}
                                                className={FORM_DATE_CLASS}
                                            />
                                        </div>
                                        <div>
                                            <label className={FORM_LABEL_CLASS}>
                                                Tanggal Jatuh Tempo <span className="text-rose-500">*</span>
                                            </label>
                                            <ConstructionDatePicker
                                                required
                                                value={createForm.data.due_date}
                                                onChange={(val) => createForm.setData('due_date', val)}
                                                placeholder="Pilih tanggal..."
                                                className={FORM_DATE_CLASS}
                                            />
                                        </div>
                                    </div>

                                    {finNeedsAccount && (
                                        <div className="mt-4 w-full">
                                            <label className={FORM_LABEL_CLASS}>
                                                Masuk ke Rekening <span className="text-rose-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <select
                                                    required
                                                    value={createForm.data.account_id}
                                                    onChange={(e) => createForm.setData('account_id', e.target.value)}
                                                    className={FORM_SELECT_CLASS}
                                                >
                                                    <option value="">Pilih rekening...</option>
                                                    {accounts.map((a) => (
                                                        <option key={a.id} value={a.id}>
                                                            {a.code} · {a.name}
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Card 3: Keterangan */}
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="mb-3.5 flex items-center justify-between">
                                        <span className="inline-flex items-center gap-2 text-[13px] font-bold text-slate-800">
                                            <FileText className="h-4 w-4 text-blue-500" />
                                            Keterangan
                                        </span>
                                        <span className="rounded-[6px] bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-500">
                                            Opsional
                                        </span>
                                    </div>
                                    <label className={FORM_LABEL_CLASS}>Catatan (Opsional)</label>
                                    <textarea
                                        rows={2}
                                        value={createForm.data.notes}
                                        onChange={(e) => createForm.setData('notes', e.target.value)}
                                        placeholder="Misal: Pembelian material atau rincian pinjaman..."
                                        className={FORM_TEXTAREA_CLASS}
                                    />
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="mx-6 mt-1 mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-slate-200/75 bg-white/85 px-4 py-2.5 shadow-2xs">
                                <div className="flex items-center gap-2.5 text-[12px] font-medium text-slate-600">
                                    <ProgressRing done={safeCreateFilled} total={createTotalReq} />
                                    <span>
                                        <strong className="text-slate-900">{safeCreateFilled} dari {createTotalReq}</strong> isian wajib terisi
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setCreateModal(false)}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                                    >
                                        <X className="h-3.5 w-3.5 text-rose-500" />
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={createForm.processing}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60"
                                    >
                                        <Check className="h-3.5 w-3.5" />
                                        Simpan
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ===================== MODAL 3: INPUT PEMBAYARAN (Holsite 1:1) ===================== */}
            {payDebt && (
                <div
                    onClick={() => setPayDebtId(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between px-6 pt-5 pb-4">
                            <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Wallet className="h-4.5 w-4.5" />
                                </span>
                                <h3 className="text-[17px] font-semibold tracking-tight text-slate-900">
                                    Input Pembayaran
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPayDebtId(null)}
                                className="flex h-8 w-8 items-center justify-center rounded-[8px] text-slate-400 transition hover:bg-white hover:text-slate-700"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={submitPay} className="flex min-h-0 flex-1 flex-col">
                            <div className="flex-1 space-y-3.5 overflow-y-auto px-6 pb-4 text-xs">
                                {/* Card 1: Input Pembayaran Hutang */}
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="mb-4 flex items-center justify-between">
                                        <span className="inline-flex items-center gap-2 text-[13px] font-bold text-slate-800">
                                            <Receipt className="h-4 w-4 text-emerald-600" />
                                            Input Pembayaran {payDebt.direction === 'receivable' ? 'Piutang' : 'Hutang'}
                                        </span>
                                        <span className="rounded-[6px] bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                                            {payMissingReq === 0 ? 'Lengkap' : `${payMissingReq} wajib diisi`}
                                        </span>
                                    </div>

                                    <div className="space-y-4">
                                        <div>
                                            <label className={FORM_LABEL_CLASS}>Pilih Termin Pembayaran</label>
                                            <div className="relative">
                                                <select
                                                    value={payForm.data.term_label}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        const matched = (payDebt.source_terms ?? []).find((t) => t.name === val);
                                                        payForm.setData((prev) => ({
                                                            ...prev,
                                                            term_label: val,
                                                            amount: matched && matched.amount <= payDebt.remaining_amount ? matched.amount : prev.amount,
                                                        }));
                                                    }}
                                                    className={FORM_SELECT_CLASS}
                                                >
                                                    <option value="">-- Pilih Termin --</option>
                                                    {(payDebt.source_terms ?? []).map((t) => (
                                                        <option key={t.id} value={t.name}>
                                                            {t.name} ({formatRp(t.amount)})
                                                        </option>
                                                    ))}
                                                    <option value="Pelunasan / Cicilan">Pelunasan / Cicilan</option>
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div>
                                                <label className={FORM_LABEL_CLASS}>
                                                    Tanggal Transaksi <span className="text-rose-500">*</span>
                                                </label>
                                                <ConstructionDatePicker
                                                    required
                                                    value={payForm.data.payment_date}
                                                    onChange={(val) => payForm.setData('payment_date', val)}
                                                    className={FORM_DATE_CLASS}
                                                />
                                            </div>
                                            <div>
                                                <label className={FORM_LABEL_CLASS}>
                                                    Sumber Dana (Kas/Bank) <span className="text-rose-500">*</span>
                                                </label>
                                                <div className="relative">
                                                    <select
                                                        required
                                                        value={payForm.data.account_id}
                                                        onChange={(e) => payForm.setData('account_id', e.target.value)}
                                                        className={FORM_SELECT_CLASS}
                                                    >
                                                        <option value="">Pilih rekening...</option>
                                                        {accounts.map((a) => (
                                                            <option key={a.id} value={a.id}>
                                                                {a.code} · {a.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="sm:max-w-[50%]">
                                            <label className={FORM_LABEL_CLASS}>
                                                Nominal Pembayaran <span className="text-rose-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <RupiahInput
                                                    min={1}
                                                    max={payDebt.remaining_amount}
                                                    required
                                                    value={payForm.data.amount}
                                                    onValueChange={(val) => payForm.setData('amount', val)}
                                                    className={cn(
                                                        FORM_CONTROL_CLASS,
                                                        'pr-16 font-semibold',
                                                        payForm.data.amount === 0 ? 'text-slate-500' : 'text-slate-900',
                                                    )}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => payForm.setData('amount', payDebt.remaining_amount)}
                                                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-[6px] px-2 py-1 text-[11px] font-bold text-blue-600 transition hover:bg-blue-50"
                                                >
                                                    Lunas
                                                </button>
                                            </div>
                                            <p className="font-num mt-1.5 text-[11px] text-slate-400">
                                                Maks: {formatRp(payDebt.remaining_amount)}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Card 2: Dokumentasi */}
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="mb-3.5 flex items-center justify-between">
                                        <span className="inline-flex items-center gap-2 text-[13px] font-bold text-slate-800">
                                            <UploadCloud className="h-4 w-4 text-blue-500" />
                                            Dokumentasi
                                        </span>
                                        <span className="rounded-[6px] bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-500">
                                            Opsional
                                        </span>
                                    </div>

                                    <div>
                                        <label className={FORM_LABEL_CLASS}>Catatan / Referensi (Opsional)</label>
                                        <textarea
                                            rows={2}
                                            value={payForm.data.notes}
                                            onChange={(e) => payForm.setData('notes', e.target.value)}
                                            placeholder="Misal: Bukti transfer BCA no. 12938102, atau catatan tahap pembayaran..."
                                            className={FORM_TEXTAREA_CLASS}
                                        />
                                    </div>

                                    <div className="mt-4">
                                        <label className={FORM_LABEL_CLASS}>Bukti Transfer (Opsional)</label>
                                        <div
                                            onDragOver={(e) => e.preventDefault()}
                                            onDrop={(e) => {
                                                e.preventDefault();
                                                const f = e.dataTransfer.files?.[0];
                                                if (f) payForm.setData('proof', f);
                                            }}
                                            className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-slate-200 bg-[#EEF2F6]/60 px-4 py-6 text-center"
                                        >
                                            <UploadCloud className="mb-2 h-6 w-6 text-slate-400" />
                                            <p className="text-xs font-bold text-slate-700">
                                                {payForm.data.proof ? payForm.data.proof.name : 'Tarik file ke sini'}
                                            </p>
                                            <p className="mt-0.5 text-[10.5px] text-slate-400">
                                                PNG, JPG, PDF max 5MB
                                            </p>
                                            <input
                                                ref={proofInputRef}
                                                type="file"
                                                accept=".png,.jpg,.jpeg,.webp,.pdf"
                                                onChange={(e) => payForm.setData('proof', e.target.files?.[0] ?? null)}
                                                className="hidden"
                                            />
                                            <div className="mt-3 flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => proofInputRef.current?.click()}
                                                    className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                                                >
                                                    <FolderOpen className="h-3.5 w-3.5 text-slate-500" />
                                                    Pilih File
                                                </button>
                                                {payForm.data.proof && (
                                                    <button
                                                        type="button"
                                                        onClick={() => payForm.setData('proof', null)}
                                                        className="text-[11px] font-semibold text-rose-600 hover:underline"
                                                    >
                                                        Hapus
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="mx-6 mt-1 mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-slate-200/75 bg-white/85 px-4 py-2.5 shadow-2xs">
                                <div className="flex items-center gap-2.5 text-[12px] font-medium text-slate-600">
                                    <ProgressRing done={payFilledReq} total={3} />
                                    <span>
                                        <strong className="text-slate-900">{payFilledReq} dari 3</strong> isian wajib terisi
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setPayDebtId(null)}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                                    >
                                        <X className="h-3.5 w-3.5 text-rose-500" />
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={payForm.processing}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60"
                                    >
                                        <Check className="h-3.5 w-3.5" />
                                        Simpan
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ===================== MODAL 1B: RINCIAN DOKUMEN FINANSIAL (PIUTANG PROYEK — Screenshots 1 & 2) ===================== */}
            {detailReceivable && (() => {
                const paidPct = detailReceivable.contract_value > 0
                    ? Math.min(100, Math.round((detailReceivable.paid_amount / detailReceivable.contract_value) * 100))
                    : 0;
                const dueInfo =
                    detailReceivable.days_until_due === null
                        ? 'Tidak ada jatuh tempo'
                        : detailReceivable.remaining_amount <= 0
                          ? 'Sudah lunas'
                          : detailReceivable.days_until_due < 0
                            ? `Lewat ${Math.abs(detailReceivable.days_until_due)} hari`
                            : detailReceivable.days_until_due === 0
                              ? 'Jatuh tempo hari ini'
                              : `Jatuh tempo ${detailReceivable.days_until_due} hari lagi`;

                return (
                    <div
                        onClick={() => setDetailReceivableProjectId(null)}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
                        >
                            {/* Header */}
                            <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4">
                                <div className="flex items-center gap-3">
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                        <FileText className="h-4.5 w-4.5" />
                                    </span>
                                    <div>
                                        <h3 className="text-[17px] font-semibold tracking-tight text-slate-900">
                                            Rincian Dokumen Finansial
                                        </h3>
                                        <p className="text-[11.5px] text-slate-500">
                                            Arsip transaksi keuangan, rincian item pekerjaan, dan riwayat pembayaran dokumen ini.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setDetailReceivableProjectId(null)}
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 transition hover:text-slate-700"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            {/* Body */}
                            <div className="flex-1 space-y-3.5 overflow-y-auto px-6 pb-4">
                                {/* Card 1: Identitas Dokumen */}
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="mb-3.5 flex items-center gap-2 text-xs font-bold text-slate-800">
                                        <Receipt className="h-4 w-4 text-violet-500" />
                                        Identitas Dokumen
                                    </div>

                                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="flex items-center gap-3.5">
                                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-blue-600 ring-1 ring-sky-100">
                                                <Users className="h-5 w-5" />
                                            </span>
                                            <div>
                                                <p className="text-base font-bold text-slate-900">{detailReceivable.client_name}</p>
                                                <p className="mt-0.5 text-[11.5px] text-slate-500">
                                                    <span className="font-mono font-semibold text-slate-600">{detailReceivable.invoice_ref}</span>
                                                    {' '}&middot; Piutang
                                                </p>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5 text-[11.5px] sm:min-w-[265px]">
                                            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5">
                                                <span className="text-slate-500">Total Nilai</span>
                                                <strong className="font-num text-slate-900">{formatRp(detailReceivable.contract_value)}</strong>
                                            </div>
                                            <div className="grid grid-cols-2 gap-1.5">
                                                <div className="flex items-center justify-between rounded-lg bg-emerald-50/70 px-2.5 py-1.5">
                                                    <span className="text-[10.5px] text-slate-500">Terbayar</span>
                                                    <strong className="font-num text-[11px] text-emerald-700">{formatRp(detailReceivable.paid_amount)}</strong>
                                                </div>
                                                <div className="flex items-center justify-between rounded-lg bg-amber-50/70 px-2.5 py-1.5">
                                                    <span className="text-[10.5px] text-slate-500">Sisa Tagihan</span>
                                                    <strong className="font-num text-[11px] text-amber-700">{formatRp(detailReceivable.remaining_amount)}</strong>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Progress Bar */}
                                    <div className="mt-4 flex items-center gap-3">
                                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                                            <div
                                                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                                                style={{ width: `${paidPct}%` }}
                                            />
                                        </div>
                                        <span className="font-num text-[11.5px] font-bold text-slate-700">{paidPct}%</span>
                                    </div>

                                    {/* 3 Info Fields */}
                                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                                        <div>
                                            <p className="mb-1.5 text-[11px] font-semibold text-slate-600">Tanggal Jatuh Tempo</p>
                                            <div className="rounded-[8px] border border-slate-200/70 bg-[#EEF2F6] px-3.5 py-2.5 text-[12px] font-medium text-slate-800">
                                                {detailReceivable.due_date_formatted || '-'}
                                            </div>
                                        </div>
                                        <div>
                                            <p className="mb-1.5 text-[11px] font-semibold text-slate-600">Proyek Terkait</p>
                                            <div
                                                className="truncate rounded-[8px] border border-slate-200/70 bg-[#EEF2F6] px-3.5 py-2.5 text-[12px] font-medium text-slate-800"
                                                title={detailReceivable.project_name}
                                            >
                                                {detailReceivable.project_name}
                                            </div>
                                        </div>
                                        <div>
                                            <p className="mb-1.5 text-[11px] font-semibold text-slate-600">Ref. Eksternal</p>
                                            <div className="truncate rounded-[8px] border border-slate-200/70 bg-[#EEF2F6] px-3.5 py-2.5 text-[12px] font-medium text-slate-800">
                                                {detailReceivable.reference_number || '-'}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Card 2: Tabs */}
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="inline-flex rounded-full bg-slate-100 p-1 text-xs font-semibold">
                                        <button
                                            type="button"
                                            onClick={() => setDetailSubTab('items')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition',
                                                detailSubTab === 'items'
                                                    ? 'bg-white text-blue-700 shadow-2xs ring-1 ring-blue-500/40'
                                                    : 'text-slate-600 hover:text-slate-900',
                                            )}
                                        >
                                            <Package className="h-3.5 w-3.5 text-orange-500" />
                                            Rincian Progress Pekerjaan / Tagihan
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDetailSubTab('payments')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition',
                                                detailSubTab === 'payments'
                                                    ? 'bg-white text-blue-700 shadow-2xs ring-1 ring-blue-500/40'
                                                    : 'text-slate-600 hover:text-slate-900',
                                            )}
                                        >
                                            <Receipt className="h-3.5 w-3.5 text-emerald-600" />
                                            Riwayat Pembayaran
                                        </button>
                                    </div>

                                    {detailSubTab === 'items' ? (
                                        <div className="mt-4">
                                            {detailReceivable.terms.length > 0 ? (
                                                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
                                                    {detailReceivable.terms.map((t) => {
                                                        const tMeta = PAYMENT_STATUS_META[t.status] ?? PAYMENT_STATUS_META.unpaid;
                                                        return (
                                                            <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                                                                <div>
                                                                    <p className="font-semibold text-slate-900">{t.name}</p>
                                                                    <p className="text-[10.5px] text-slate-500">
                                                                        {t.target_date_formatted ? `Target ${t.target_date_formatted} · ` : ''}
                                                                        <span className="font-semibold">{tMeta.label}</span>
                                                                        {t.paid_amount > 0 && t.remaining_amount > 0 && (
                                                                            <> · Sisa {formatRp(t.remaining_amount)}</>
                                                                        )}
                                                                    </p>
                                                                </div>
                                                                <strong className="font-num whitespace-nowrap text-slate-900">
                                                                    {formatRp(t.amount)}
                                                                </strong>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-3.5 text-xs text-slate-500">
                                                    <Info className="h-4 w-4 shrink-0 text-slate-400" />
                                                    <span>Tidak ada rincian item untuk dokumen ini.</span>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200/80">
                                            <table className="w-full text-left text-xs">
                                                <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                                    <tr>
                                                        <th className="px-3.5 py-2.5">Tgl. Bayar</th>
                                                        <th className="px-3 py-2.5">Termin</th>
                                                        <th className="px-3 py-2.5 text-right">Nominal</th>
                                                        <th className="px-3 py-2.5">Rekening</th>
                                                        <th className="px-3 py-2.5 text-center">Bukti</th>
                                                        <th className="px-3 py-2.5 text-center">Aksi</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {detailReceivable.payments.length === 0 ? (
                                                        <tr>
                                                            <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                                                                Belum ada riwayat pembayaran.
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        detailReceivable.payments.map((p) => (
                                                            <tr key={p.id} className="hover:bg-slate-50/60">
                                                                <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-700">{p.payment_date}</td>
                                                                <td className="max-w-[120px] truncate px-3 py-2.5 text-slate-600">{p.term_name || '-'}</td>
                                                                <td className="font-num px-3 py-2.5 text-right font-bold whitespace-nowrap text-slate-900">
                                                                    {formatRp(p.amount)}
                                                                </td>
                                                                <td className="max-w-[130px] truncate px-3 py-2.5 text-slate-600">
                                                                    {p.account_name || '-'}
                                                                </td>
                                                                <td className="px-3 py-2.5 text-center">
                                                                    {p.proof_url ? (
                                                                        <a
                                                                            href={p.proof_url}
                                                                            target="_blank"
                                                                            rel="noreferrer"
                                                                            title="Lihat bukti transfer"
                                                                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-blue-600 hover:bg-blue-50"
                                                                        >
                                                                            <Paperclip className="h-3.5 w-3.5" />
                                                                        </a>
                                                                    ) : (
                                                                        <span className="text-slate-300">—</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-2.5 text-center">
                                                                    <button
                                                                        type="button"
                                                                        title="Hapus pembayaran"
                                                                        onClick={() => {
                                                                            if (confirm(`Hapus pembayaran ${p.ref_no} (${formatRp(p.amount)})?`)) {
                                                                                router.delete(
                                                                                    route('construction.projects.payments.destroy', [
                                                                                        detailReceivable.project_id,
                                                                                        p.id,
                                                                                    ]),
                                                                                    { preserveScroll: true },
                                                                                );
                                                                            }
                                                                        }}
                                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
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

                            {/* Footer */}
                            <div className="mx-6 mt-1 mb-5 flex items-center justify-between gap-3 rounded-[12px] border border-slate-200/75 bg-white/85 px-4 py-2.5 shadow-2xs">
                                <span
                                    className={cn(
                                        'inline-flex items-center gap-1.5 rounded-[8px] border bg-[#EEF2F6]/70 px-3 py-1.5 text-[11px] font-medium',
                                        detailReceivable.is_overdue && detailReceivable.remaining_amount > 0
                                            ? 'border-rose-200 bg-rose-50/70 text-rose-600'
                                            : 'border-slate-200/70 text-slate-600',
                                    )}
                                >
                                    <CalendarClock className="h-3.5 w-3.5 text-sky-500" />
                                    {dueInfo}
                                </span>
                                <div className="flex items-center gap-2">
                                    {detailReceivable.remaining_amount > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const target = detailReceivable;
                                                setDetailReceivableProjectId(null);
                                                openPayReceivableModal(target);
                                            }}
                                            className="h-9 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm hover:brightness-105"
                                        >
                                            Input Pembayaran
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setDetailReceivableProjectId(null)}
                                        className="h-9 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                                    >
                                        Tutup
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ===================== MODAL 4: INPUT PENERIMAAN PIUTANG (Screenshot 3) ===================== */}
            {payReceivable && (
                <div
                    onClick={() => setPayReceivableProjectId(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-center justify-between px-6 pt-5 pb-4">
                            <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Wallet className="h-4.5 w-4.5" />
                                </span>
                                <h3 className="text-[17px] font-semibold tracking-tight text-slate-900">
                                    Input Pembayaran
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPayReceivableProjectId(null)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 transition hover:text-slate-700"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={submitReceivablePayment} className="flex min-h-0 flex-1 flex-col">
                            <div className="flex-1 space-y-3.5 overflow-y-auto px-6 pb-4 text-xs">
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="mb-4 flex items-center justify-between">
                                        <span className="inline-flex items-center gap-2 text-[13px] font-bold text-slate-800">
                                            <Users className="h-4 w-4 text-violet-500" />
                                            Input Penerimaan Piutang
                                        </span>
                                        <span
                                            className={cn(
                                                'rounded-[6px] px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                rcvMissingReq === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-violet-50 text-violet-700',
                                            )}
                                        >
                                            {rcvMissingReq === 0 ? 'Lengkap' : `${rcvMissingReq} wajib diisi`}
                                        </span>
                                    </div>

                                    {payReceivable.terms.length === 0 && (
                                        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-800">
                                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                                            <p>
                                                Proyek <strong>{payReceivable.project_name}</strong> belum memiliki jadwal termin.{' '}
                                                <Link
                                                    href={route('construction.projects.show', { project: payReceivable.project_id, tab: 'payments' })}
                                                    className="font-bold underline hover:text-amber-950"
                                                >
                                                    Buat termin di Pembayaran Klien
                                                </Link>{' '}
                                                terlebih dahulu.
                                            </p>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div>
                                            <label className={FORM_LABEL_CLASS}>
                                                Tanggal Transaksi <span className="text-rose-500">*</span>
                                            </label>
                                            <ConstructionDatePicker
                                                required
                                                value={rcvPayDate}
                                                onChange={setRcvPayDate}
                                                className={FORM_DATE_CLASS}
                                            />
                                        </div>
                                        <div>
                                            <label className={FORM_LABEL_CLASS}>
                                                Mulai Potong dari Termin <span className="text-rose-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <select
                                                    required
                                                    value={rcvTermId}
                                                    onChange={(e) => setRcvTermId(e.target.value)}
                                                    className={FORM_SELECT_CLASS}
                                                >
                                                    <option value="">-- Pilih Termin --</option>
                                                    {payReceivable.terms.map((t) => (
                                                        <option key={t.id} value={String(t.id)}>
                                                            {t.name} ({t.remaining_amount > 0 ? `Sisa ${formatRp(t.remaining_amount)}` : 'Lunas'})
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>
                                        <div>
                                            <label className={FORM_LABEL_CLASS}>
                                                Nominal Pembayaran <span className="text-rose-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <RupiahInput
                                                    min={1}
                                                    max={payReceivable.remaining_amount}
                                                    required
                                                    value={rcvAmount}
                                                    onValueChange={setRcvAmount}
                                                    className={cn(
                                                        FORM_CONTROL_CLASS,
                                                        'pr-16 font-semibold',
                                                        rcvAmount === 0 ? 'text-slate-500' : 'text-slate-900',
                                                    )}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setRcvAmount(payReceivable.remaining_amount)}
                                                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-[6px] px-2 py-1 text-[11px] font-bold text-blue-600 transition hover:bg-blue-50"
                                                >
                                                    Lunas
                                                </button>
                                            </div>
                                            <p className="font-num mt-1.5 text-[11px] text-slate-400">
                                                Maks: {formatRp(payReceivable.remaining_amount)}
                                            </p>
                                        </div>
                                        <div>
                                            <label className={FORM_LABEL_CLASS}>
                                                Rekening Tujuan (Kas/Bank) <span className="text-rose-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <select
                                                    required
                                                    value={rcvAccountId}
                                                    onChange={(e) => setRcvAccountId(e.target.value)}
                                                    className={FORM_SELECT_CLASS}
                                                >
                                                    <option value="">Pilih rekening...</option>
                                                    {accounts.map((a) => (
                                                        <option key={a.id} value={String(a.id)}>
                                                            {a.code} · {a.name}
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="mb-3.5 flex items-center justify-between">
                                        <span className="inline-flex items-center gap-2 text-[13px] font-bold text-slate-800">
                                            <UploadCloud className="h-4 w-4 text-blue-500" />
                                            Dokumentasi
                                        </span>
                                        <span className="rounded-[6px] bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-500">
                                            Opsional
                                        </span>
                                    </div>
                                    <label className={FORM_LABEL_CLASS}>Catatan / Referensi (Opsional)</label>
                                    <textarea
                                        rows={2}
                                        value={rcvNotes}
                                        onChange={(e) => setRcvNotes(e.target.value)}
                                        placeholder="Misal: Bukti transfer BCA no. 12938102, atau catatan tahap pembayaran..."
                                        className={FORM_TEXTAREA_CLASS}
                                    />
                                </div>
                            </div>

                            <div className="mx-6 mt-1 mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-slate-200/75 bg-white/85 px-4 py-2.5 shadow-2xs">
                                <div className="flex items-center gap-2.5 text-[12px] font-medium text-slate-600">
                                    <ProgressRing done={rcvFilledReq} total={4} />
                                    <span>
                                        <strong className="text-slate-900">{rcvFilledReq} dari 4</strong> isian wajib terisi
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setPayReceivableProjectId(null)}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                                    >
                                        <X className="h-3.5 w-3.5 text-rose-500" />
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={rcvSubmitting || rcvMissingReq > 0 || payReceivable.terms.length === 0}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60"
                                    >
                                        <Check className="h-3.5 w-3.5" />
                                        Simpan
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ===================== FLOATING ACTION MENU (Unclipped outside table scroll) ===================== */}
            {openMenu && (activeMenuDebt || activeMenuReceivable) && (
                <div
                    ref={menuRef}
                    style={{ top: openMenu.top, left: openMenu.left }}
                    className="fixed z-40 w-[186px] rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl"
                >
                    {activeMenuReceivable && (
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    setDetailDebtId(null);
                                    setDetailSubTab('items');
                                    setDetailReceivableProjectId(activeMenuReceivable.project_id);
                                    setOpenMenu(null);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                                <Eye className="h-4 w-4 text-slate-500" />
                                Lihat Rincian
                            </button>
                            {activeMenuReceivable.remaining_amount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        openPayReceivableModal(activeMenuReceivable);
                                        setOpenMenu(null);
                                    }}
                                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-emerald-700 transition hover:bg-emerald-50"
                                >
                                    <Wallet className="h-4 w-4" />
                                    Input Pembayaran
                                </button>
                            )}
                            <Link
                                href={route('construction.projects.show', {
                                    project: activeMenuReceivable.project_id,
                                    tab: 'payments',
                                })}
                                onClick={() => setOpenMenu(null)}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-blue-600 transition hover:bg-blue-50"
                            >
                                <Receipt className="h-4 w-4" />
                                Buka Pembayaran
                            </Link>
                        </>
                    )}
                    {activeMenuDebt && (
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    setDetailReceivableProjectId(null);
                                    setDetailSubTab('items');
                                    setDetailDebtId(activeMenuDebt.id);
                                    setOpenMenu(null);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                                <Eye className="h-4 w-4 text-slate-500" />
                                Lihat Rincian
                            </button>
                            {activeMenuDebt.remaining_amount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        openPayModal(activeMenuDebt);
                                        setOpenMenu(null);
                                    }}
                                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-emerald-700 transition hover:bg-emerald-50"
                                >
                                    <Wallet className="h-4 w-4" />
                                    Input Pembayaran
                                </button>
                            )}
                            {(!activeMenuDebt.source_type || activeMenuDebt.source_type === 'manual') &&
                                activeMenuDebt.paid_amount === 0 && (
                                    <>
                                        <div className="my-1 border-t border-slate-100" />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const target = activeMenuDebt;
                                                setOpenMenu(null);
                                                if (confirm(`Hapus catatan ${target.ref_no}?`)) {
                                                    router.delete(route('construction.debts.destroy', target.id), {
                                                        preserveScroll: true,
                                                    });
                                                }
                                            }}
                                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                            Hapus
                                        </button>
                                    </>
                                )}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
