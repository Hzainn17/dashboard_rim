import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    ChevronDown,
    ChevronRight,
    Database,
    Eye,
    FolderKanban,
    HardHat,
    Landmark,
    Package,
    Pencil,
    Plus,
    Search,
    Sparkles,
    Trash2,
    Truck,
    Users,
    Wrench,
    X,
} from 'lucide-react';
import { ReportTablePagination } from '@/Components/construction/ReportSparklineWidgets';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import {
    EMPLOYMENT_TYPE_LABELS,
    EQUIPMENT_CATEGORIES,
    formatRp,
    PAY_CYCLE_LABELS,
    PROJECT_STATUS_META,
    PTKP_OPTIONS,
    WORKER_ROLE_LABELS,
} from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

type MasterSection =
    | 'hub'
    | 'accounts'
    | 'suppliers'
    | 'materials'
    | 'equipments'
    | 'workers'
    | 'clients'
    | 'projects';

const VALID_SECTIONS: MasterSection[] = [
    'hub',
    'accounts',
    'suppliers',
    'materials',
    'equipments',
    'workers',
    'clients',
    'projects',
];

interface AccountRow {
    id: number;
    code: string;
    name: string;
    account_type: 'bank' | 'petty_cash';
    bank_name: string | null;
    account_number: string | null;
    account_holder: string | null;
    opening_balance: number;
    balance: number;
    project_id: number | null;
    project_name: string | null;
    is_active: boolean;
    notes: string | null;
}

interface SupplierRow {
    id: number;
    code: string;
    name: string;
    category: string;
    contact_person: string | null;
    phone: string | null;
    address: string | null;
    bank_name: string | null;
    bank_account: string | null;
    is_active: boolean;
    notes: string | null;
    purchases_count: number;
    debts_count: number;
}

interface MaterialRow {
    id: number;
    code: string;
    name: string;
    category: string;
    unit: string;
    default_price: number;
    is_active: boolean;
    notes: string | null;
}

interface EquipmentRow {
    id: number;
    code: string;
    name: string;
    category: string;
    unit: string;
    specification: string | null;
    ownership_type: string;
    default_daily_rate: number;
    is_active: boolean;
    notes: string | null;
    rentals_count: number;
}

interface WorkerRow {
    id: number;
    code: string;
    name: string;
    role_type: string;
    specialty: string | null;
    phone: string | null;
    id_number: string | null;
    address: string | null;
    daily_rate: number;
    overtime_hourly_rate: number;
    pay_cycle: string;
    employment_type: string;
    ptkp_status: string | null;
    bank_name: string | null;
    bank_account: string | null;
    bank_account_holder: string | null;
    is_active: boolean;
    notes: string | null;
    project_assignments_count: number;
    active_project_codes: string[];
    placement_status: 'assigned' | 'standby';
}

interface ClientRow {
    name: string;
    phone: string | null;
    location: string | null;
    projects_count: number;
    total_contract: number;
}

interface ProjectRow {
    id: number;
    code: string;
    name: string;
    client_name: string;
    location: string | null;
    construction_type: string;
    status: string;
    estimated_budget: number;
    due_date: string | null;
}

interface Props extends PageProps {
    accounts: AccountRow[];
    suppliers: SupplierRow[];
    materials: MaterialRow[];
    equipments: EquipmentRow[];
    workers: WorkerRow[];
    clients: ClientRow[];
    projects: ProjectRow[];
}

const SUPPLIER_CATEGORY_LABELS: Record<string, string> = {
    material: 'Toko Material',
    subkon: 'Subkontraktor',
    alat: 'Rental Alat',
    logistik: 'Logistik & Angkutan',
    lainnya: 'Lainnya',
};

const INPUT_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3.5 text-[12.5px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none';

const SELECT_CLASS =
    'h-10 w-full cursor-pointer appearance-none rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] pr-9 pl-3.5 text-[12.5px] font-medium text-slate-800 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none';

const FILTER_SELECT_CLASS =
    'h-9 cursor-pointer appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pr-8 pl-3 text-xs font-semibold text-slate-700 outline-none transition hover:border-slate-300 focus:border-blue-500 focus:bg-white';

const LABEL_CLASS = 'mb-1.5 block text-[12px] font-semibold text-slate-700';

const CODE_BADGE_CLASS =
    'inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700';

const PRIMARY_BTN_CLASS =
    'inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50';

const SECONDARY_BTN_CLASS =
    'inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50';

function KpiCard({
    label,
    value,
    sub,
    tone = 'sky',
    icon: Icon,
}: {
    label: string;
    value: string;
    sub: string;
    tone?: 'sky' | 'emerald' | 'amber' | 'violet' | 'rose' | 'orange' | 'cyan';
    icon: typeof Landmark;
}) {
    const toneStyles: Record<typeof tone, { card: string; iconWrap: string; val: string }> = {
        sky: {
            card: 'border-sky-200/75 from-sky-50/90 via-white to-white',
            iconWrap: 'bg-sky-100 text-sky-600',
            val: 'text-slate-900',
        },
        emerald: {
            card: 'border-emerald-200/75 from-emerald-50/90 via-white to-white',
            iconWrap: 'bg-emerald-100 text-emerald-600',
            val: 'text-emerald-700',
        },
        amber: {
            card: 'border-amber-200/75 from-amber-50/90 via-white to-white',
            iconWrap: 'bg-amber-100 text-amber-600',
            val: 'text-amber-700',
        },
        violet: {
            card: 'border-violet-200/75 from-violet-50/90 via-white to-white',
            iconWrap: 'bg-violet-100 text-violet-600',
            val: 'text-violet-700',
        },
        rose: {
            card: 'border-rose-200/75 from-rose-50/90 via-white to-white',
            iconWrap: 'bg-rose-100 text-rose-600',
            val: 'text-rose-700',
        },
        orange: {
            card: 'border-orange-200/75 from-orange-50/90 via-white to-white',
            iconWrap: 'bg-orange-100 text-orange-600',
            val: 'text-orange-700',
        },
        cyan: {
            card: 'border-cyan-200/75 from-cyan-50/90 via-white to-white',
            iconWrap: 'bg-cyan-100 text-cyan-600',
            val: 'text-cyan-700',
        },
    };
    const st = toneStyles[tone];

    return (
        <div className={cn('rounded-2xl border bg-gradient-to-b p-5 shadow-xs', st.card)}>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <span className={cn('flex h-6 w-6 items-center justify-center rounded-lg', st.iconWrap)}>
                    <Icon className="h-3.5 w-3.5" />
                </span>
                {label}
            </div>
            <p className={cn('font-num mt-3 text-[21px] font-bold tracking-tight', st.val)}>{value}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{sub}</p>
        </div>
    );
}

function ModalShell({
    title,
    subtitle,
    icon: Icon,
    iconClass,
    maxWidth = 'max-w-[560px]',
    onClose,
    onSubmit,
    submitLabel = 'Simpan',
    processing = false,
    children,
}: {
    title: string;
    subtitle: string;
    icon: typeof Landmark;
    iconClass: string;
    maxWidth?: string;
    onClose: () => void;
    onSubmit?: (e: React.FormEvent) => void;
    submitLabel?: string;
    processing?: boolean;
    children: React.ReactNode;
}) {
    const content = (
        <>
            <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                <div className="flex items-center gap-3">
                    <span
                        className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white shadow-2xs',
                            iconClass,
                        )}
                    >
                        <Icon className="h-4.5 w-4.5" />
                    </span>
                    <div>
                        <h2 className="text-[17px] font-bold tracking-tight text-slate-900">{title}</h2>
                        <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Tutup modal"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 transition hover:text-slate-800"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">{children}</div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                <button type="button" onClick={onClose} className={SECONDARY_BTN_CLASS}>
                    {onSubmit ? 'Batal' : 'Tutup'}
                </button>
                {onSubmit && (
                    <button type="submit" disabled={processing} className={PRIMARY_BTN_CLASS}>
                        <Check className="h-3.5 w-3.5" />
                        {submitLabel}
                    </button>
                )}
            </div>
        </>
    );

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
        >
            {onSubmit ? (
                <form
                    onSubmit={onSubmit}
                    onClick={(e) => e.stopPropagation()}
                    className={cn(
                        'flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl',
                        maxWidth,
                    )}
                >
                    {content}
                </form>
            ) : (
                <div
                    onClick={(e) => e.stopPropagation()}
                    className={cn(
                        'flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl',
                        maxWidth,
                    )}
                >
                    {content}
                </div>
            )}
        </div>
    );
}

function EmptyTableRow({ colSpan, message }: { colSpan: number; message: string }) {
    return (
        <tr>
            <td colSpan={colSpan} className="px-5 py-14 text-center">
                <Database className="mx-auto mb-2.5 h-8 w-8 text-slate-200" />
                <p className="text-xs font-semibold text-slate-500">{message}</p>
            </td>
        </tr>
    );
}

function readInitialSection(): MasterSection {
    if (typeof window === 'undefined') return 'hub';
    const raw = new URLSearchParams(window.location.search).get('section') as MasterSection | null;
    return raw && VALID_SECTIONS.includes(raw) ? raw : 'hub';
}

export default function ConstructionMasterDataIndex({
    accounts,
    suppliers,
    materials,
    equipments,
    workers,
    clients,
    projects,
}: Props) {
    const [section, setSection] = useState<MasterSection>(readInitialSection);
    const [hubSearch, setHubSearch] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [workerPlacementFilter, setWorkerPlacementFilter] = useState<'all' | 'assigned' | 'standby'>('all');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    // Modals (Add & Edit & Detail)
    const [accountModalOpen, setAccountModalOpen] = useState(false);
    const [editingAccount, setEditingAccount] = useState<AccountRow | null>(null);

    const [supplierModalOpen, setSupplierModalOpen] = useState(false);
    const [editingSupplier, setEditingSupplier] = useState<SupplierRow | null>(null);

    const [materialModalOpen, setMaterialModalOpen] = useState(false);
    const [editingMaterial, setEditingMaterial] = useState<MaterialRow | null>(null);

    const [equipmentModalOpen, setEquipmentModalOpen] = useState(false);
    const [editingEquipment, setEditingEquipment] = useState<EquipmentRow | null>(null);
    const [detailEquipment, setDetailEquipment] = useState<EquipmentRow | null>(null);

    const [workerModalOpen, setWorkerModalOpen] = useState(false);
    const [editingWorker, setEditingWorker] = useState<WorkerRow | null>(null);
    const [detailWorker, setDetailWorker] = useState<WorkerRow | null>(null);

    const accountForm = useForm({
        name: '',
        account_type: 'bank' as 'bank' | 'petty_cash',
        bank_name: '',
        account_number: '',
        account_holder: '',
        opening_balance: 0,
        project_id: '',
        notes: '',
    });

    const supplierForm = useForm({
        name: '',
        category: 'material',
        contact_person: '',
        phone: '',
        address: '',
        bank_name: '',
        bank_account: '',
        notes: '',
    });

    const materialForm = useForm({
        name: '',
        category: 'Struktur',
        unit: 'Sak',
        default_price: 0,
        notes: '',
    });

    const equipmentForm = useForm({
        name: '',
        category: 'Alat Ringan',
        unit: 'Unit',
        specification: '',
        ownership_type: 'rental',
        default_daily_rate: 0,
        is_active: true,
        notes: '',
    });

    const workerForm = useForm({
        name: '',
        role_type: 'tukang',
        specialty: '',
        phone: '',
        id_number: '',
        address: '',
        daily_rate: 175000,
        overtime_hourly_rate: 25000,
        pay_cycle: 'daily',
        employment_type: 'harian',
        ptkp_status: '',
        bank_name: '',
        bank_account: '',
        bank_account_holder: '',
        is_active: true,
        notes: '',
    });

    useEffect(() => {
        setPage(1);
    }, [section, searchQuery, categoryFilter, workerPlacementFilter]);

    const switchSection = (next: MasterSection) => {
        setSection(next);
        setSearchQuery('');
        setCategoryFilter('all');
        setWorkerPlacementFilter('all');
        setPage(1);
        if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            if (next === 'hub') {
                url.searchParams.delete('section');
            } else {
                url.searchParams.set('section', next);
            }
            window.history.replaceState(null, '', url.toString());
        }
    };

    // Open Account Modal
    const openCreateAccount = () => {
        setEditingAccount(null);
        accountForm.clearErrors();
        accountForm.setData({
            name: '',
            account_type: 'bank',
            bank_name: '',
            account_number: '',
            account_holder: '',
            opening_balance: 0,
            project_id: '',
            notes: '',
        });
        setAccountModalOpen(true);
    };

    const openEditAccount = (acc: AccountRow) => {
        setEditingAccount(acc);
        accountForm.clearErrors();
        accountForm.setData({
            name: acc.name,
            account_type: acc.account_type,
            bank_name: acc.bank_name ?? '',
            account_number: acc.account_number ?? '',
            account_holder: acc.account_holder ?? '',
            opening_balance: acc.opening_balance,
            project_id: acc.project_id ? String(acc.project_id) : '',
            notes: acc.notes ?? '',
        });
        setAccountModalOpen(true);
    };

    // Open Supplier Modal
    const openCreateSupplier = () => {
        setEditingSupplier(null);
        supplierForm.clearErrors();
        supplierForm.setData({
            name: '',
            category: 'material',
            contact_person: '',
            phone: '',
            address: '',
            bank_name: '',
            bank_account: '',
            notes: '',
        });
        setSupplierModalOpen(true);
    };

    const openEditSupplier = (s: SupplierRow) => {
        setEditingSupplier(s);
        supplierForm.clearErrors();
        supplierForm.setData({
            name: s.name,
            category: s.category,
            contact_person: s.contact_person ?? '',
            phone: s.phone ?? '',
            address: s.address ?? '',
            bank_name: s.bank_name ?? '',
            bank_account: s.bank_account ?? '',
            notes: s.notes ?? '',
        });
        setSupplierModalOpen(true);
    };

    // Open Material Modal
    const openCreateMaterial = () => {
        setEditingMaterial(null);
        materialForm.clearErrors();
        materialForm.setData({
            name: '',
            category: 'Struktur',
            unit: 'Sak',
            default_price: 0,
            notes: '',
        });
        setMaterialModalOpen(true);
    };

    const openEditMaterial = (m: MaterialRow) => {
        setEditingMaterial(m);
        materialForm.clearErrors();
        materialForm.setData({
            name: m.name,
            category: m.category,
            unit: m.unit,
            default_price: m.default_price,
            notes: m.notes ?? '',
        });
        setMaterialModalOpen(true);
    };

    // Open Equipment Modal
    const openCreateEquipment = () => {
        setEditingEquipment(null);
        equipmentForm.clearErrors();
        equipmentForm.setData({
            name: '',
            category: 'Alat Ringan',
            unit: 'Unit',
            specification: '',
            ownership_type: 'rental',
            default_daily_rate: 0,
            is_active: true,
            notes: '',
        });
        setEquipmentModalOpen(true);
    };

    const openEditEquipment = (eq: EquipmentRow) => {
        setEditingEquipment(eq);
        equipmentForm.clearErrors();
        equipmentForm.setData({
            name: eq.name,
            category: eq.category,
            unit: eq.unit,
            specification: eq.specification ?? '',
            ownership_type: eq.ownership_type || 'rental',
            default_daily_rate: eq.default_daily_rate,
            is_active: eq.is_active,
            notes: eq.notes ?? '',
        });
        setEquipmentModalOpen(true);
    };

    // Open Worker Modal
    const openCreateWorker = () => {
        setEditingWorker(null);
        workerForm.clearErrors();
        workerForm.setData({
            name: '',
            role_type: 'tukang',
            specialty: '',
            phone: '',
            id_number: '',
            address: '',
            daily_rate: 175000,
            overtime_hourly_rate: 25000,
            pay_cycle: 'daily',
            employment_type: 'harian',
            ptkp_status: '',
            bank_name: '',
            bank_account: '',
            bank_account_holder: '',
            is_active: true,
            notes: '',
        });
        setWorkerModalOpen(true);
    };

    const openEditWorker = (w: WorkerRow) => {
        setEditingWorker(w);
        workerForm.clearErrors();
        workerForm.setData({
            name: w.name,
            role_type: w.role_type,
            specialty: w.specialty ?? '',
            phone: w.phone ?? '',
            id_number: w.id_number ?? '',
            address: w.address ?? '',
            daily_rate: w.daily_rate,
            overtime_hourly_rate: w.overtime_hourly_rate,
            pay_cycle: w.pay_cycle || 'daily',
            employment_type: w.employment_type || 'harian',
            ptkp_status: w.ptkp_status ?? '',
            bank_name: w.bank_name ?? '',
            bank_account: w.bank_account ?? '',
            bank_account_holder: w.bank_account_holder ?? '',
            is_active: w.is_active,
            notes: w.notes ?? '',
        });
        setWorkerModalOpen(true);
    };

    // Submit handlers
    const submitAccount = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingAccount) {
            accountForm.put(route('construction.accounts.update', editingAccount.id), {
                preserveScroll: true,
                onSuccess: () => setAccountModalOpen(false),
            });
        } else {
            accountForm.post(route('construction.accounts.store'), {
                preserveScroll: true,
                onSuccess: () => setAccountModalOpen(false),
            });
        }
    };

    const submitSupplier = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingSupplier) {
            supplierForm.put(route('construction.suppliers.update', editingSupplier.id), {
                preserveScroll: true,
                onSuccess: () => setSupplierModalOpen(false),
            });
        } else {
            supplierForm.post(route('construction.suppliers.store'), {
                preserveScroll: true,
                onSuccess: () => setSupplierModalOpen(false),
            });
        }
    };

    const submitMaterial = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingMaterial) {
            materialForm.put(route('construction.materials.update', editingMaterial.id), {
                preserveScroll: true,
                onSuccess: () => setMaterialModalOpen(false),
            });
        } else {
            materialForm.post(route('construction.materials.store'), {
                preserveScroll: true,
                onSuccess: () => setMaterialModalOpen(false),
            });
        }
    };

    const submitEquipment = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingEquipment) {
            equipmentForm.put(route('construction.equipments.update', editingEquipment.id), {
                preserveScroll: true,
                onSuccess: () => setEquipmentModalOpen(false),
            });
        } else {
            equipmentForm.post(route('construction.equipments.store'), {
                preserveScroll: true,
                onSuccess: () => setEquipmentModalOpen(false),
            });
        }
    };

    const submitWorker = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingWorker) {
            workerForm.put(route('construction.workers.update', editingWorker.id), {
                preserveScroll: true,
                onSuccess: () => setWorkerModalOpen(false),
            });
        } else {
            workerForm.post(route('construction.workers.store'), {
                preserveScroll: true,
                onSuccess: () => setWorkerModalOpen(false),
            });
        }
    };

    // Filtered datasets
    const materialCategories = useMemo(
        () => Array.from(new Set(materials.map((m) => m.category))).sort(),
        [materials],
    );

    const filteredAccounts = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return accounts.filter((a) => {
            if (categoryFilter !== 'all' && a.account_type !== categoryFilter) return false;
            if (!q) return true;
            return (
                a.name.toLowerCase().includes(q) ||
                a.code.toLowerCase().includes(q) ||
                (a.bank_name || '').toLowerCase().includes(q) ||
                (a.account_number || '').toLowerCase().includes(q)
            );
        });
    }, [accounts, searchQuery, categoryFilter]);

    const filteredSuppliers = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return suppliers.filter((s) => {
            if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
            if (!q) return true;
            return (
                s.name.toLowerCase().includes(q) ||
                s.code.toLowerCase().includes(q) ||
                (s.contact_person || '').toLowerCase().includes(q) ||
                (s.phone || '').toLowerCase().includes(q)
            );
        });
    }, [suppliers, searchQuery, categoryFilter]);

    const filteredMaterials = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return materials.filter((m) => {
            if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
            if (!q) return true;
            return (
                m.name.toLowerCase().includes(q) ||
                m.code.toLowerCase().includes(q) ||
                m.category.toLowerCase().includes(q) ||
                m.unit.toLowerCase().includes(q)
            );
        });
    }, [materials, searchQuery, categoryFilter]);

    const filteredEquipments = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return equipments.filter((eq) => {
            if (categoryFilter !== 'all' && eq.category !== categoryFilter) return false;
            if (!q) return true;
            return (
                eq.name.toLowerCase().includes(q) ||
                eq.code.toLowerCase().includes(q) ||
                (eq.specification || '').toLowerCase().includes(q)
            );
        });
    }, [equipments, searchQuery, categoryFilter]);

    const filteredWorkers = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return workers.filter((w) => {
            if (categoryFilter !== 'all' && w.role_type !== categoryFilter) return false;
            if (workerPlacementFilter !== 'all' && w.placement_status !== workerPlacementFilter) return false;
            if (!q) return true;
            return (
                w.name.toLowerCase().includes(q) ||
                w.code.toLowerCase().includes(q) ||
                (w.specialty || '').toLowerCase().includes(q) ||
                (w.phone || '').toLowerCase().includes(q)
            );
        });
    }, [workers, searchQuery, categoryFilter, workerPlacementFilter]);

    const filteredClients = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return clients;
        return clients.filter(
            (c) =>
                c.name.toLowerCase().includes(q) ||
                (c.phone || '').toLowerCase().includes(q) ||
                (c.location || '').toLowerCase().includes(q),
        );
    }, [clients, searchQuery]);

    const filteredProjects = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return projects;
        return projects.filter(
            (p) =>
                p.name.toLowerCase().includes(q) ||
                p.code.toLowerCase().includes(q) ||
                p.client_name.toLowerCase().includes(q),
        );
    }, [projects, searchQuery]);

    const slicePage = <T,>(rows: T[]): T[] => {
        const start = (Math.max(1, page) - 1) * pageSize;
        return rows.slice(start, start + pageSize);
    };

    const hubCards: Array<{
        id: Exclude<MasterSection, 'hub'>;
        title: string;
        description: string;
        countLabel: string;
        badge: string;
        badgeClass: string;
        icon: typeof Truck;
        iconBoxClass: string;
        hoverClass: string;
        footerHoverClass: string;
    }> = [
        {
            id: 'accounts',
            title: 'Rekening Bank & Kas',
            description: 'Rekening perusahaan dan kas lapangan beserta saldo awal.',
            countLabel: `${accounts.length} Akun`,
            badge: 'BNK / KAS',
            badgeClass: 'bg-sky-50 text-sky-700',
            icon: Landmark,
            iconBoxClass: 'bg-[#0284C7] text-white',
            hoverClass: 'hover:border-sky-300 hover:shadow-[0_8px_24px_-8px_rgba(2,132,199,0.28)]',
            footerHoverClass: 'group-hover:text-sky-700',
        },
        {
            id: 'suppliers',
            title: 'Suppliers & Vendor',
            description: 'Toko bangunan, vendor material, subkon, dan rental alat.',
            countLabel: `${suppliers.length} Supplier`,
            badge: 'SUP',
            badgeClass: 'bg-amber-50 text-amber-700',
            icon: Truck,
            iconBoxClass: 'bg-[#F59E0B] text-white',
            hoverClass: 'hover:border-amber-300 hover:shadow-[0_8px_24px_-8px_rgba(245,158,11,0.28)]',
            footerHoverClass: 'group-hover:text-amber-700',
        },
        {
            id: 'materials',
            title: 'Material & Item',
            description: 'Katalog material standar, kategori, satuan, dan harga acuan.',
            countLabel: `${materials.length} Item`,
            badge: 'ITM',
            badgeClass: 'bg-emerald-50 text-emerald-700',
            icon: Package,
            iconBoxClass: 'bg-[#10B981] text-white',
            hoverClass: 'hover:border-emerald-300 hover:shadow-[0_8px_24px_-8px_rgba(16,185,129,0.28)]',
            footerHoverClass: 'group-hover:text-emerald-700',
        },
        {
            id: 'equipments',
            title: 'Alat & Equipment',
            description: 'Master mesin, scaffolding, dan inventaris alat studio.',
            countLabel: `${equipments.length} Alat`,
            badge: 'ALT',
            badgeClass: 'bg-cyan-50 text-cyan-700',
            icon: Wrench,
            iconBoxClass: 'bg-[#06B6D4] text-white',
            hoverClass: 'hover:border-cyan-300 hover:shadow-[0_8px_24px_-8px_rgba(6,182,212,0.28)]',
            footerHoverClass: 'group-hover:text-cyan-700',
        },
        {
            id: 'workers',
            title: 'Pekerja & Tukang',
            description: 'Mandor, tukang, kenek, tarif harian, lembur, dan rekening.',
            countLabel: `${workers.length} Pekerja`,
            badge: 'WRK',
            badgeClass: 'bg-orange-50 text-orange-700',
            icon: HardHat,
            iconBoxClass: 'bg-[#EA580C] text-white',
            hoverClass: 'hover:border-orange-300 hover:shadow-[0_8px_24px_-8px_rgba(234,88,12,0.28)]',
            footerHoverClass: 'group-hover:text-orange-700',
        },
        {
            id: 'clients',
            title: 'Direktori Klien',
            description: 'Rekap pemilik proyek, kontak WhatsApp, dan nilai kontrak.',
            countLabel: `${clients.length} Klien`,
            badge: 'KLIEN',
            badgeClass: 'bg-violet-50 text-violet-700',
            icon: Users,
            iconBoxClass: 'bg-[#8B5CF6] text-white',
            hoverClass: 'hover:border-violet-300 hover:shadow-[0_8px_24px_-8px_rgba(139,92,246,0.28)]',
            footerHoverClass: 'group-hover:text-violet-700',
        },
        {
            id: 'projects',
            title: 'Arsip Proyek',
            description: 'Daftar master seluruh proyek aktif, persiapan, dan selesai.',
            countLabel: `${projects.length} Proyek`,
            badge: 'PRJ',
            badgeClass: 'bg-slate-100 text-slate-600',
            icon: FolderKanban,
            iconBoxClass: 'bg-[#334155] text-white',
            hoverClass: 'hover:border-slate-300 hover:shadow-[0_8px_24px_-8px_rgba(51,65,85,0.24)]',
            footerHoverClass: 'group-hover:text-slate-900',
        },
    ];

    const filteredHubCards = useMemo(() => {
        const hq = hubSearch.trim().toLowerCase();
        if (!hq) return hubCards;
        return hubCards.filter(
            (c) =>
                c.title.toLowerCase().includes(hq) ||
                c.description.toLowerCase().includes(hq) ||
                c.badge.toLowerCase().includes(hq),
        );
    }, [hubSearch, accounts.length, suppliers.length, materials.length, equipments.length, workers.length, clients.length, projects.length]);

    const sectionMeta: Record<
        Exclude<MasterSection, 'hub'>,
        {
            title: string;
            subtitle: string;
            tableTitle: string;
            icon: typeof Landmark;
            iconBox: string;
            addLabel?: string;
            onAdd?: () => void;
        }
    > = {
        accounts: {
            title: 'Rekening Bank & Kas',
            subtitle: 'Sumber dana utama untuk termin klien, pembelian, dan kas lapangan.',
            tableTitle: 'Daftar Rekening Bank & Dompet Kas',
            icon: Landmark,
            iconBox: 'bg-sky-50 text-sky-600',
            addLabel: 'Tambah Rekening / Kas',
            onAdd: openCreateAccount,
        },
        suppliers: {
            title: 'Suppliers & Vendor',
            subtitle: 'Direktori toko material, subkontraktor, dan rental alat proyek.',
            tableTitle: 'Daftar Supplier & Vendor',
            icon: Truck,
            iconBox: 'bg-amber-50 text-amber-600',
            addLabel: 'Tambah Supplier',
            onAdd: openCreateSupplier,
        },
        materials: {
            title: 'Material & Item',
            subtitle: 'Katalog standar material konstruksi agar input pembelian lebih cepat.',
            tableTitle: 'Katalog Material & Item',
            icon: Package,
            iconBox: 'bg-emerald-50 text-emerald-600',
            addLabel: 'Tambah Material',
            onAdd: openCreateMaterial,
        },
        equipments: {
            title: 'Alat & Equipment',
            subtitle: 'Master mesin, scaffolding, dan alat berat beserta tarif sewa acuan.',
            tableTitle: 'Daftar Alat & Equipment',
            icon: Wrench,
            iconBox: 'bg-cyan-50 text-cyan-600',
            addLabel: 'Tambah Alat',
            onAdd: openCreateEquipment,
        },
        workers: {
            title: 'Pekerja & Tukang',
            subtitle: 'Daftar master mandor, tukang, kenek, dan tarif upah standar.',
            tableTitle: 'Daftar Pekerja & Tukang',
            icon: HardHat,
            iconBox: 'bg-orange-50 text-orange-600',
            addLabel: 'Tambah Pekerja',
            onAdd: openCreateWorker,
        },
        clients: {
            title: 'Direktori Klien',
            subtitle: 'Tersinkron otomatis dari seluruh proyek konstruksi terdaftar.',
            tableTitle: 'Daftar Klien Konstruksi',
            icon: Users,
            iconBox: 'bg-violet-50 text-violet-600',
        },
        projects: {
            title: 'Arsip Proyek',
            subtitle: 'Ringkasan seluruh proyek lapangan RIM Konstruksi.',
            tableTitle: 'Daftar Master Proyek',
            icon: FolderKanban,
            iconBox: 'bg-slate-100 text-slate-700',
        },
    };

    const needsStarterSeed =
        accounts.length === 0 ||
        suppliers.length === 0 ||
        materials.length === 0 ||
        workers.length === 0 ||
        equipments.length === 0;

    const renderSectionKpis = () => {
        if (section === 'accounts') {
            const totalBalance = accounts.reduce((a, b) => a + b.balance, 0);
            const bankBalance = accounts.filter((a) => a.account_type === 'bank').reduce((a, b) => a + b.balance, 0);
            const pettyBalance = accounts.filter((a) => a.account_type === 'petty_cash').reduce((a, b) => a + b.balance, 0);
            return (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <KpiCard icon={Landmark} tone="sky" label="Total Saldo Kas & Bank" value={formatRp(totalBalance)} sub="Seluruh rekening aktif" />
                    <KpiCard icon={Landmark} tone="emerald" label="Saldo Bank" value={formatRp(bankBalance)} sub={`${accounts.filter((a) => a.account_type === 'bank').length} rekening bank`} />
                    <KpiCard icon={Landmark} tone="amber" label="Kas Lapangan" value={formatRp(pettyBalance)} sub={`${accounts.filter((a) => a.account_type === 'petty_cash').length} dompet kas kecil`} />
                    <KpiCard icon={Database} tone="violet" label="Total Akun Terdaftar" value={`${accounts.length} Akun`} sub={`${accounts.filter((a) => a.is_active).length} aktif digunakan`} />
                </div>
            );
        }
        if (section === 'suppliers') {
            const tokoCount = suppliers.filter((s) => s.category === 'material').length;
            const subAlatCount = suppliers.filter((s) => s.category === 'subkon' || s.category === 'alat').length;
            const totalTx = suppliers.reduce((a, b) => a + (b.purchases_count || 0), 0);
            return (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <KpiCard icon={Truck} tone="amber" label="Total Supplier" value={`${suppliers.length} Vendor`} sub="Terdaftar di master data" />
                    <KpiCard icon={Package} tone="emerald" label="Toko Material" value={`${tokoCount} Toko`} sub="Penyedia bahan bangunan" />
                    <KpiCard icon={Wrench} tone="sky" label="Subkon & Rental Alat" value={`${subAlatCount} Mitra`} sub="Jasa borongan & sewa alat" />
                    <KpiCard icon={Database} tone="violet" label="Total Transaksi Nota" value={`${totalTx} Nota`} sub="Riwayat pembelian terhubung" />
                </div>
            );
        }
        if (section === 'materials') {
            const avgPrice = materials.length > 0 ? Math.round(materials.reduce((a, b) => a + b.default_price, 0) / materials.length) : 0;
            const activeCount = materials.filter((m) => m.is_active).length;
            return (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <KpiCard icon={Package} tone="emerald" label="Total Item Katalog" value={`${materials.length} Item`} sub="Standar material proyek" />
                    <KpiCard icon={Database} tone="sky" label="Total Kategori" value={`${materialCategories.length} Kategori`} sub="Kelompok material terdaftar" />
                    <KpiCard icon={Landmark} tone="amber" label="Rata-Rata Harga Acuan" value={formatRp(avgPrice)} sub="Per satuan default item" />
                    <KpiCard icon={Check} tone="violet" label="Item Aktif" value={`${activeCount} Item`} sub="Siap dipilih saat belanja" />
                </div>
            );
        }
        if (section === 'equipments') {
            const ownedCount = equipments.filter((e) => e.ownership_type === 'owned').length;
            const rentalCount = equipments.filter((e) => e.ownership_type !== 'owned').length;
            const rentalsTotal = equipments.reduce((a, b) => a + (b.rentals_count || 0), 0);
            return (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <KpiCard icon={Wrench} tone="cyan" label="Total Alat" value={`${equipments.length} Alat`} sub="Terdaftar di katalog" />
                    <KpiCard icon={Check} tone="emerald" label="Milik Sendiri" value={`${ownedCount} Unit`} sub="Inventaris perusahaan" />
                    <KpiCard icon={Truck} tone="amber" label="Sewa / Vendor" value={`${rentalCount} Jenis`} sub="Rental dari pihak ketiga" />
                    <KpiCard icon={Database} tone="violet" label="Total Riwayat Sewa" value={`${rentalsTotal} Kali`} sub="Transaksi sewa tercatat" />
                </div>
            );
        }
        if (section === 'workers') {
            const assignedCount = workers.filter((w) => w.placement_status === 'assigned').length;
            const standbyCount = workers.filter((w) => w.placement_status === 'standby').length;
            const avgRate = workers.length > 0 ? Math.round(workers.reduce((a, b) => a + b.daily_rate, 0) / workers.length) : 0;
            return (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <KpiCard icon={HardHat} tone="orange" label="Total Pekerja" value={`${workers.length} Orang`} sub={`${workers.filter((w) => w.is_active).length} berstatus aktif`} />
                    <KpiCard icon={Check} tone="emerald" label="Aktif di Proyek" value={`${assignedCount} Orang`} sub="Sedang bertugas di lapangan" />
                    <KpiCard icon={Users} tone="sky" label="Standby" value={`${standbyCount} Orang`} sub="Siap ditugaskan ke proyek" />
                    <KpiCard icon={Landmark} tone="amber" label="Rata-Rata Tarif Harian" value={formatRp(avgRate)} sub="Standar upah per hari" />
                </div>
            );
        }
        if (section === 'clients') {
            const totalProjects = clients.reduce((a, b) => a + b.projects_count, 0);
            const totalContract = clients.reduce((a, b) => a + b.total_contract, 0);
            const avgContract = clients.length > 0 ? Math.round(totalContract / clients.length) : 0;
            return (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <KpiCard icon={Users} tone="violet" label="Total Klien" value={`${clients.length} Klien`} sub="Tersinkron dari proyek" />
                    <KpiCard icon={FolderKanban} tone="sky" label="Total Proyek Terkait" value={`${totalProjects} Proyek`} sub="Gabungan semua klien" />
                    <KpiCard icon={Landmark} tone="emerald" label="Total Nilai Kontrak" value={formatRp(totalContract)} sub="Akumulasi kontrak klien" />
                    <KpiCard icon={Database} tone="amber" label="Rata-Rata Nilai Kontrak" value={formatRp(avgContract)} sub="Per klien konstruksi" />
                </div>
            );
        }
        const ongoingCount = projects.filter((p) => p.status === 'ongoing').length;
        const doneCount = projects.filter((p) => p.status === 'done' || p.status === 'completed' || p.status === 'retention').length;
        const totalBudget = projects.reduce((a, b) => a + b.estimated_budget, 0);
        return (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <KpiCard icon={FolderKanban} tone="sky" label="Total Proyek" value={`${projects.length} Proyek`} sub="Arsip konstruksi lengkap" />
                <KpiCard icon={HardHat} tone="amber" label="Sedang Berjalan" value={`${ongoingCount} Proyek`} sub="Aktif di lapangan" />
                <KpiCard icon={Check} tone="emerald" label="Selesai / Retensi" value={`${doneCount} Proyek`} sub="Telah rampung / pemeliharaan" />
                <KpiCard icon={Landmark} tone="violet" label="Total Nilai Kontrak" value={formatRp(totalBudget)} sub="Nilai gabungan portofolio" />
            </div>
        );
    };

    const activeMeta = section !== 'hub' ? sectionMeta[section] : null;
    const ActiveIcon = activeMeta?.icon ?? Database;

    return (
        <ConstructionShell
            activeNav="master-data"
            searchQuery={section === 'hub' ? hubSearch : searchQuery}
            onSearchChange={section === 'hub' ? setHubSearch : setSearchQuery}
            searchPlaceholder={section === 'hub' ? 'Cari kategori master data...' : 'Cari kode atau nama...'}
        >
            <Head title={activeMeta ? `${activeMeta.title} — Master Data` : 'Master Data — RIM Konstruksi'} />

            {/* VIEW 1: HOLSITE 4-COLUMN MASTER DATA HUB */}
            {section === 'hub' ? (
                <div className="space-y-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Master Data</h1>
                            <p className="mt-1 text-xs text-slate-500 sm:text-[13px]">
                                Kelola data referensi rekening, supplier, material, alat, pekerja, klien, dan proyek.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-full sm:w-56">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={hubSearch}
                                    onChange={(e) => setHubSearch(e.target.value)}
                                    placeholder="Cari kategori..."
                                    className="h-9 w-full rounded-[8px] border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-700 shadow-2xs outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
                                />
                            </div>
                            {needsStarterSeed && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        router.post(route('construction.master-data.seed'), {}, { preserveScroll: true })
                                    }
                                    className={PRIMARY_BTN_CLASS}
                                >
                                    <Sparkles className="h-3.5 w-3.5" />
                                    Isi Data Awal
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {filteredHubCards.map((card) => {
                            const Icon = card.icon;
                            return (
                                <button
                                    key={card.id}
                                    type="button"
                                    onClick={() => switchSection(card.id)}
                                    className={cn(
                                        'group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-xs transition duration-150 hover:-translate-y-0.5',
                                        card.hoverClass,
                                    )}
                                >
                                    <div>
                                        <div className="flex items-start justify-between gap-2">
                                            <span
                                                className={cn(
                                                    'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-xs transition-transform duration-150 group-hover:scale-105',
                                                    card.iconBoxClass,
                                                )}
                                            >
                                                <Icon className="h-5 w-5" strokeWidth={1.9} />
                                            </span>
                                            <span
                                                className={cn(
                                                    'rounded-md px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase',
                                                    card.badgeClass,
                                                )}
                                            >
                                                {card.badge}
                                            </span>
                                        </div>

                                        <h2 className="mt-4 text-[15px] font-bold tracking-tight text-slate-900">
                                            {card.title}
                                        </h2>
                                        <p className="mt-1.5 min-h-[36px] text-xs leading-relaxed text-slate-500">
                                            {card.description}
                                        </p>
                                    </div>

                                    <div
                                        className={cn(
                                            'mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs font-semibold text-slate-600 transition',
                                            card.footerHoverClass,
                                        )}
                                    >
                                        <span className="font-num font-bold text-slate-800">{card.countLabel}</span>
                                        <span className="inline-flex items-center gap-1">
                                            Kelola
                                            <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            ) : (
                /* VIEW 2: UNIFIED DETAIL SUB-VIEW */
                <div className="space-y-5">
                    {/* Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                            <button
                                type="button"
                                onClick={() => switchSection('hub')}
                                aria-label="Kembali ke Master Data"
                                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                            >
                                <ArrowLeft className="h-4 w-4" />
                            </button>
                            <div>
                                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                                    {activeMeta?.title}
                                </h1>
                                <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                                    {activeMeta?.subtitle}
                                </p>
                            </div>
                        </div>

                        {activeMeta?.onAdd && (
                            <button type="button" onClick={activeMeta.onAdd} className={PRIMARY_BTN_CLASS}>
                                <Plus className="h-3.5 w-3.5" />
                                {activeMeta.addLabel}
                            </button>
                        )}
                    </div>

                    {/* 4 Gradient KPI Cards */}
                    {renderSectionKpis()}

                    {/* Soft Pill Switcher */}
                    <div>
                        <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                            {(
                                [
                                    { key: 'accounts', label: `Rekening & Kas (${accounts.length})` },
                                    { key: 'suppliers', label: `Suppliers (${suppliers.length})` },
                                    { key: 'materials', label: `Material (${materials.length})` },
                                    { key: 'equipments', label: `Alat (${equipments.length})` },
                                    { key: 'workers', label: `Pekerja (${workers.length})` },
                                    { key: 'clients', label: `Klien (${clients.length})` },
                                    { key: 'projects', label: `Proyek (${projects.length})` },
                                ] as Array<{ key: Exclude<MasterSection, 'hub'>; label: string }>
                            ).map((pill) => (
                                <button
                                    key={pill.key}
                                    type="button"
                                    onClick={() => switchSection(pill.key)}
                                    className={cn(
                                        'rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                                        section === pill.key
                                            ? 'bg-white text-blue-600 shadow-xs'
                                            : 'text-slate-600 hover:text-slate-900',
                                    )}
                                >
                                    {pill.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Unified Table Card */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                            <div className="flex items-center gap-2.5">
                                <span
                                    className={cn(
                                        'flex h-8 w-8 items-center justify-center rounded-xl',
                                        activeMeta?.iconBox,
                                    )}
                                >
                                    <ActiveIcon className="h-4 w-4" />
                                </span>
                                <h2 className="text-[14px] font-bold text-slate-900">{activeMeta?.tableTitle}</h2>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                {section === 'accounts' && (
                                    <div className="relative">
                                        <select
                                            value={categoryFilter}
                                            onChange={(e) => setCategoryFilter(e.target.value)}
                                            aria-label="Filter tipe rekening"
                                            className={FILTER_SELECT_CLASS}
                                        >
                                            <option value="all">Semua Tipe</option>
                                            <option value="bank">Rekening Bank</option>
                                            <option value="petty_cash">Kas Lapangan</option>
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    </div>
                                )}

                                {section === 'suppliers' && (
                                    <div className="relative">
                                        <select
                                            value={categoryFilter}
                                            onChange={(e) => setCategoryFilter(e.target.value)}
                                            aria-label="Filter kategori supplier"
                                            className={FILTER_SELECT_CLASS}
                                        >
                                            <option value="all">Semua Kategori</option>
                                            {Object.entries(SUPPLIER_CATEGORY_LABELS).map(([k, label]) => (
                                                <option key={k} value={k}>
                                                    {label}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    </div>
                                )}

                                {section === 'materials' && (
                                    <div className="relative">
                                        <select
                                            value={categoryFilter}
                                            onChange={(e) => setCategoryFilter(e.target.value)}
                                            aria-label="Filter kategori material"
                                            className={FILTER_SELECT_CLASS}
                                        >
                                            <option value="all">Semua Kategori</option>
                                            {materialCategories.map((cat) => (
                                                <option key={cat} value={cat}>
                                                    {cat}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    </div>
                                )}

                                {section === 'equipments' && (
                                    <div className="relative">
                                        <select
                                            value={categoryFilter}
                                            onChange={(e) => setCategoryFilter(e.target.value)}
                                            aria-label="Filter kategori alat"
                                            className={FILTER_SELECT_CLASS}
                                        >
                                            <option value="all">Semua Kategori</option>
                                            {EQUIPMENT_CATEGORIES.map((cat) => (
                                                <option key={cat} value={cat}>
                                                    {cat}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    </div>
                                )}

                                {section === 'workers' && (
                                    <>
                                        <div className="relative">
                                            <select
                                                value={workerPlacementFilter}
                                                onChange={(e) =>
                                                    setWorkerPlacementFilter(
                                                        e.target.value as 'all' | 'assigned' | 'standby',
                                                    )
                                                }
                                                aria-label="Filter penempatan pekerja"
                                                className={FILTER_SELECT_CLASS}
                                            >
                                                <option value="all">Semua Penempatan</option>
                                                <option value="assigned">Aktif di Proyek</option>
                                                <option value="standby">Standby</option>
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                        </div>
                                        <div className="relative">
                                            <select
                                                value={categoryFilter}
                                                onChange={(e) => setCategoryFilter(e.target.value)}
                                                aria-label="Filter jabatan pekerja"
                                                className={FILTER_SELECT_CLASS}
                                            >
                                                <option value="all">Semua Jabatan</option>
                                                {Object.entries(WORKER_ROLE_LABELS).map(([k, label]) => (
                                                    <option key={k} value={k}>
                                                        {label}
                                                    </option>
                                                ))}
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </>
                                )}

                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Cari kode atau nama..."
                                        className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* TABLE: ACCOUNTS */}
                        {section === 'accounts' && (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-5 py-3">Kode</th>
                                                <th className="px-4 py-3">Nama Rekening / Kas</th>
                                                <th className="px-4 py-3">Tipe &amp; No. Rekening</th>
                                                <th className="px-4 py-3 text-right">Saldo Awal</th>
                                                <th className="px-4 py-3 text-right">Saldo Saat Ini</th>
                                                <th className="px-5 py-3 text-right">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {filteredAccounts.length === 0 ? (
                                                <EmptyTableRow
                                                    colSpan={6}
                                                    message="Belum ada rekening atau kas terdaftar."
                                                />
                                            ) : (
                                                slicePage(filteredAccounts).map((acc) => (
                                                    <tr key={acc.id} className="transition hover:bg-slate-50/60">
                                                        <td className="px-5 py-3.5 whitespace-nowrap">
                                                            <span className={CODE_BADGE_CLASS}>{acc.code}</span>
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <p className="font-semibold text-slate-900">{acc.name}</p>
                                                            <p className="mt-0.5 text-[11px] text-slate-400">
                                                                {acc.project_name
                                                                    ? `Khusus Proyek: ${acc.project_name}`
                                                                    : 'Umum / Perusahaan (CMPNY)'}
                                                            </p>
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <span
                                                                className={cn(
                                                                    'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                                    acc.account_type === 'petty_cash'
                                                                        ? 'bg-amber-50 text-amber-700'
                                                                        : 'bg-sky-50 text-sky-700',
                                                                )}
                                                            >
                                                                {acc.account_type === 'petty_cash'
                                                                    ? 'Kas Lapangan'
                                                                    : acc.bank_name || 'Bank'}
                                                            </span>
                                                            {acc.account_number && (
                                                                <p className="mt-0.5 font-mono text-[10.5px] text-slate-500">
                                                                    {acc.account_number}
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="font-num px-4 py-3.5 text-right text-slate-500">
                                                            {formatRp(acc.opening_balance)}
                                                        </td>
                                                        <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                            {formatRp(acc.balance)}
                                                        </td>
                                                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditAccount(acc)}
                                                                    title="Edit Rekening"
                                                                    className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-500 transition hover:border-blue-300 hover:text-blue-600"
                                                                >
                                                                    <Pencil className="h-3.5 w-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        if (confirm(`Hapus rekening ${acc.code}?`)) {
                                                                            router.delete(
                                                                                route('construction.accounts.destroy', acc.id),
                                                                                { preserveScroll: true },
                                                                            );
                                                                        }
                                                                    }}
                                                                    title="Hapus Rekening"
                                                                    className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                <ReportTablePagination
                                    total={filteredAccounts.length}
                                    page={page}
                                    pageSize={pageSize}
                                    onPageChange={setPage}
                                    onPageSizeChange={setPageSize}
                                />
                            </>
                        )}

                        {/* TABLE: SUPPLIERS */}
                        {section === 'suppliers' && (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-5 py-3">Kode</th>
                                                <th className="px-4 py-3">Nama Supplier / Vendor</th>
                                                <th className="px-4 py-3">Kategori</th>
                                                <th className="px-4 py-3">Contact Person</th>
                                                <th className="px-4 py-3">Rekening</th>
                                                <th className="px-5 py-3 text-right">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {filteredSuppliers.length === 0 ? (
                                                <EmptyTableRow
                                                    colSpan={6}
                                                    message="Belum ada supplier atau vendor terdaftar."
                                                />
                                            ) : (
                                                slicePage(filteredSuppliers).map((s) => (
                                                    <tr key={s.id} className="transition hover:bg-slate-50/60">
                                                        <td className="px-5 py-3.5 whitespace-nowrap">
                                                            <span className={CODE_BADGE_CLASS}>{s.code}</span>
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <p className="font-semibold text-slate-900">{s.name}</p>
                                                            {s.address && (
                                                                <p className="mt-0.5 max-w-[240px] truncate text-[11px] text-slate-400">
                                                                    {s.address}
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3.5 whitespace-nowrap">
                                                            <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-700">
                                                                {SUPPLIER_CATEGORY_LABELS[s.category] ?? s.category}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3.5 text-slate-600">
                                                            <p className="font-medium text-slate-800">
                                                                {s.contact_person || '—'}
                                                            </p>
                                                            {s.phone && (
                                                                <p className="font-num text-[11px] text-slate-400">
                                                                    {s.phone}
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3.5 text-slate-600">
                                                            {s.bank_name || s.bank_account ? (
                                                                <span className="font-mono text-[11px]">
                                                                    {[s.bank_name, s.bank_account].filter(Boolean).join(' · ')}
                                                                </span>
                                                            ) : (
                                                                <span className="text-slate-400">—</span>
                                                            )}
                                                        </td>
                                                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditSupplier(s)}
                                                                    title="Edit Supplier"
                                                                    className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-500 transition hover:border-blue-300 hover:text-blue-600"
                                                                >
                                                                    <Pencil className="h-3.5 w-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        if (confirm(`Hapus supplier ${s.name}?`)) {
                                                                            router.delete(
                                                                                route('construction.suppliers.destroy', s.id),
                                                                                { preserveScroll: true },
                                                                            );
                                                                        }
                                                                    }}
                                                                    title="Hapus Supplier"
                                                                    className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                <ReportTablePagination
                                    total={filteredSuppliers.length}
                                    page={page}
                                    pageSize={pageSize}
                                    onPageChange={setPage}
                                    onPageSizeChange={setPageSize}
                                />
                            </>
                        )}

                        {/* TABLE: MATERIALS */}
                        {section === 'materials' && (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-5 py-3">Kode</th>
                                                <th className="px-4 py-3">Nama Material / Item</th>
                                                <th className="px-4 py-3">Kategori</th>
                                                <th className="px-4 py-3">Satuan</th>
                                                <th className="px-4 py-3 text-right">Harga Acuan</th>
                                                <th className="px-5 py-3 text-right">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {filteredMaterials.length === 0 ? (
                                                <EmptyTableRow
                                                    colSpan={6}
                                                    message="Belum ada item material terdaftar."
                                                />
                                            ) : (
                                                slicePage(filteredMaterials).map((m) => (
                                                    <tr key={m.id} className="transition hover:bg-slate-50/60">
                                                        <td className="px-5 py-3.5 whitespace-nowrap">
                                                            <span className={CODE_BADGE_CLASS}>{m.code}</span>
                                                        </td>
                                                        <td className="px-4 py-3.5 font-semibold text-slate-900">
                                                            {m.name}
                                                        </td>
                                                        <td className="px-4 py-3.5 whitespace-nowrap">
                                                            <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                                                                {m.category}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3.5 text-slate-600">{m.unit}</td>
                                                        <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                            {formatRp(m.default_price)}
                                                        </td>
                                                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditMaterial(m)}
                                                                    title="Edit Material"
                                                                    className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-500 transition hover:border-blue-300 hover:text-blue-600"
                                                                >
                                                                    <Pencil className="h-3.5 w-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        if (confirm(`Hapus material ${m.name}?`)) {
                                                                            router.delete(
                                                                                route('construction.materials.destroy', m.id),
                                                                                { preserveScroll: true },
                                                                            );
                                                                        }
                                                                    }}
                                                                    title="Hapus Material"
                                                                    className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                <ReportTablePagination
                                    total={filteredMaterials.length}
                                    page={page}
                                    pageSize={pageSize}
                                    onPageChange={setPage}
                                    onPageSizeChange={setPageSize}
                                />
                            </>
                        )}

                        {/* TABLE: EQUIPMENTS */}
                        {section === 'equipments' && (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-5 py-3">Kode</th>
                                                <th className="px-4 py-3">Nama Alat</th>
                                                <th className="px-4 py-3">Kategori</th>
                                                <th className="px-4 py-3">Satuan</th>
                                                <th className="px-4 py-3">Spesifikasi</th>
                                                <th className="px-4 py-3 text-right">Tarif Acuan / Hr</th>
                                                <th className="px-5 py-3 text-right">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {filteredEquipments.length === 0 ? (
                                                <EmptyTableRow colSpan={7} message="Belum ada data alat terdaftar." />
                                            ) : (
                                                slicePage(filteredEquipments).map((eq) => (
                                                    <tr key={eq.id} className="transition hover:bg-slate-50/60">
                                                        <td className="px-5 py-3.5 whitespace-nowrap">
                                                            <span className={CODE_BADGE_CLASS}>{eq.code}</span>
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <p className="font-semibold text-slate-900">{eq.name}</p>
                                                            <p className="mt-0.5 text-[10.5px] text-slate-400">
                                                                {eq.ownership_type === 'owned'
                                                                    ? 'Milik Sendiri'
                                                                    : 'Sewa / Vendor'}{' '}
                                                                · {eq.rentals_count} riwayat
                                                            </p>
                                                        </td>
                                                        <td className="px-4 py-3.5 whitespace-nowrap">
                                                            <span className="inline-flex rounded-full bg-cyan-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-cyan-700">
                                                                {eq.category}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3.5 text-slate-600">{eq.unit}</td>
                                                        <td className="max-w-[220px] truncate px-4 py-3.5 text-slate-500">
                                                            {eq.specification || '—'}
                                                        </td>
                                                        <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                            {formatRp(eq.default_daily_rate)}
                                                        </td>
                                                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setDetailEquipment(eq)}
                                                                    title="Detail Alat"
                                                                    className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-500 transition hover:border-cyan-300 hover:text-cyan-700"
                                                                >
                                                                    <Eye className="h-3.5 w-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditEquipment(eq)}
                                                                    title="Edit Alat"
                                                                    className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-500 transition hover:border-blue-300 hover:text-blue-600"
                                                                >
                                                                    <Pencil className="h-3.5 w-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        if (
                                                                            confirm(`Hapus alat ${eq.name} (${eq.code})?`)
                                                                        ) {
                                                                            router.delete(
                                                                                route('construction.equipments.destroy', eq.id),
                                                                                { preserveScroll: true },
                                                                            );
                                                                        }
                                                                    }}
                                                                    title="Hapus Alat"
                                                                    className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                <ReportTablePagination
                                    total={filteredEquipments.length}
                                    page={page}
                                    pageSize={pageSize}
                                    onPageChange={setPage}
                                    onPageSizeChange={setPageSize}
                                />
                            </>
                        )}

                        {/* TABLE: WORKERS */}
                        {section === 'workers' && (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-5 py-3">Kode</th>
                                                <th className="px-4 py-3">Nama Pekerja</th>
                                                <th className="px-4 py-3">Jabatan</th>
                                                <th className="px-4 py-3 text-right">Tarif Harian</th>
                                                <th className="px-4 py-3 text-right">Lembur / Jam</th>
                                                <th className="px-4 py-3">Proyek</th>
                                                <th className="px-4 py-3">Status</th>
                                                <th className="px-5 py-3 text-right">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {filteredWorkers.length === 0 ? (
                                                <EmptyTableRow
                                                    colSpan={8}
                                                    message="Belum ada data pekerja terdaftar."
                                                />
                                            ) : (
                                                slicePage(filteredWorkers).map((w) => {
                                                    const initials = w.name
                                                        .split(/\s+/)
                                                        .slice(0, 2)
                                                        .map((p) => p[0]?.toUpperCase() || '')
                                                        .join('');
                                                    return (
                                                        <tr key={w.id} className="transition hover:bg-slate-50/60">
                                                            <td className="px-5 py-3.5 whitespace-nowrap">
                                                                <span className={CODE_BADGE_CLASS}>{w.code}</span>
                                                            </td>
                                                            <td className="px-4 py-3.5">
                                                                <div className="flex items-center gap-2.5">
                                                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-100 text-[10.5px] font-bold text-orange-700">
                                                                        {initials || 'WK'}
                                                                    </span>
                                                                    <div>
                                                                        <p className="font-semibold text-slate-900">
                                                                            {w.name}
                                                                        </p>
                                                                        <p className="text-[11px] text-slate-400">
                                                                            {[
                                                                                w.specialty,
                                                                                w.phone,
                                                                                w.ptkp_status
                                                                                    ? `PTKP ${w.ptkp_status}`
                                                                                    : null,
                                                                            ]
                                                                                .filter(Boolean)
                                                                                .join(' · ') || '—'}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                                <span className="inline-flex rounded-full bg-orange-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-orange-700">
                                                                    {WORKER_ROLE_LABELS[w.role_type] ?? w.role_type}
                                                                </span>
                                                            </td>
                                                            <td className="font-num px-4 py-3.5 text-right whitespace-nowrap">
                                                                <p className="font-bold text-slate-900">
                                                                    {formatRp(w.daily_rate)}
                                                                </p>
                                                                <p className="text-[10px] text-slate-400">
                                                                    {PAY_CYCLE_LABELS[w.pay_cycle] ?? 'Per Hari'}
                                                                </p>
                                                            </td>
                                                            <td className="font-num px-4 py-3.5 text-right text-slate-700">
                                                                {formatRp(w.overtime_hourly_rate)}
                                                            </td>
                                                            <td className="px-4 py-3.5">
                                                                {w.active_project_codes?.length > 0 ? (
                                                                    <div className="flex flex-wrap gap-1">
                                                                        {w.active_project_codes.map((code) => (
                                                                            <span
                                                                                key={code}
                                                                                className="rounded-md border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700"
                                                                            >
                                                                                {code}
                                                                            </span>
                                                                        ))}
                                                                    </div>
                                                                ) : (
                                                                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                                                                        Standby
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                                <span
                                                                    className={cn(
                                                                        'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                                        w.is_active
                                                                            ? 'bg-emerald-50 text-emerald-700'
                                                                            : 'bg-slate-100 text-slate-500',
                                                                    )}
                                                                >
                                                                    {w.is_active ? 'Aktif' : 'Nonaktif'}
                                                                </span>
                                                            </td>
                                                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                                <div className="inline-flex items-center gap-1.5">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setDetailWorker(w)}
                                                                        title="Detail Pekerja"
                                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-500 transition hover:border-orange-300 hover:text-orange-700"
                                                                    >
                                                                        <Eye className="h-3.5 w-3.5" />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openEditWorker(w)}
                                                                        title="Edit Pekerja"
                                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-500 transition hover:border-blue-300 hover:text-blue-600"
                                                                    >
                                                                        <Pencil className="h-3.5 w-3.5" />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            if (
                                                                                confirm(
                                                                                    `Hapus pekerja ${w.name} (${w.code})?`,
                                                                                )
                                                                            ) {
                                                                                router.delete(
                                                                                    route(
                                                                                        'construction.workers.destroy',
                                                                                        w.id,
                                                                                    ),
                                                                                    { preserveScroll: true },
                                                                                );
                                                                            }
                                                                        }}
                                                                        title="Hapus Pekerja"
                                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                                                    >
                                                                        <Trash2 className="h-3.5 w-3.5" />
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                <ReportTablePagination
                                    total={filteredWorkers.length}
                                    page={page}
                                    pageSize={pageSize}
                                    onPageChange={setPage}
                                    onPageSizeChange={setPageSize}
                                />
                            </>
                        )}

                        {/* TABLE: CLIENTS */}
                        {section === 'clients' && (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-5 py-3">Nama Klien</th>
                                                <th className="px-4 py-3">Kontak &amp; Lokasi</th>
                                                <th className="px-4 py-3 text-center">Jumlah Proyek</th>
                                                <th className="px-5 py-3 text-right">Total Nilai Kontrak</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {filteredClients.length === 0 ? (
                                                <EmptyTableRow
                                                    colSpan={4}
                                                    message="Belum ada klien konstruksi. Data klien otomatis muncul setelah proyek dibuat."
                                                />
                                            ) : (
                                                slicePage(filteredClients).map((c, i) => (
                                                    <tr key={i} className="transition hover:bg-slate-50/60">
                                                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                                                            {c.name}
                                                        </td>
                                                        <td className="px-4 py-3.5 text-slate-600">
                                                            <p className="font-num">{c.phone || '—'}</p>
                                                            {c.location && (
                                                                <p className="text-[11px] text-slate-400">
                                                                    {c.location}
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="font-num px-4 py-3.5 text-center font-semibold text-slate-700">
                                                            {c.projects_count} proyek
                                                        </td>
                                                        <td className="font-num px-5 py-3.5 text-right font-bold text-slate-900">
                                                            {formatRp(c.total_contract)}
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                <ReportTablePagination
                                    total={filteredClients.length}
                                    page={page}
                                    pageSize={pageSize}
                                    onPageChange={setPage}
                                    onPageSizeChange={setPageSize}
                                />
                            </>
                        )}

                        {/* TABLE: PROJECTS */}
                        {section === 'projects' && (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-5 py-3">Kode</th>
                                                <th className="px-4 py-3">Proyek &amp; Klien</th>
                                                <th className="px-4 py-3">Tipe</th>
                                                <th className="px-4 py-3">Status</th>
                                                <th className="px-4 py-3 text-right">Nilai Kontrak</th>
                                                <th className="px-5 py-3 text-right">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {filteredProjects.length === 0 ? (
                                                <EmptyTableRow colSpan={6} message="Belum ada proyek konstruksi." />
                                            ) : (
                                                slicePage(filteredProjects).map((p) => {
                                                    const sm =
                                                        PROJECT_STATUS_META[p.status] ?? PROJECT_STATUS_META.ongoing;
                                                    return (
                                                        <tr key={p.id} className="transition hover:bg-slate-50/60">
                                                            <td className="px-5 py-3.5 whitespace-nowrap">
                                                                <span className={CODE_BADGE_CLASS}>{p.code}</span>
                                                            </td>
                                                            <td className="px-4 py-3.5">
                                                                <p className="font-semibold text-slate-900">{p.name}</p>
                                                                <p className="mt-0.5 text-[11px] text-slate-400">
                                                                    {p.client_name}
                                                                    {p.location ? ` · ${p.location}` : ''}
                                                                </p>
                                                            </td>
                                                            <td className="px-4 py-3.5 text-slate-600">
                                                                {p.construction_type}
                                                            </td>
                                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                                <span
                                                                    className={cn(
                                                                        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                                        sm.badgeClass,
                                                                    )}
                                                                >
                                                                    <span
                                                                        className={cn('h-1.5 w-1.5 rounded-full', sm.dotClass)}
                                                                    />
                                                                    {sm.label}
                                                                </span>
                                                            </td>
                                                            <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                                {formatRp(p.estimated_budget)}
                                                            </td>
                                                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                                <Link
                                                                    href={route('construction.projects.show', p.id)}
                                                                    className="inline-flex h-7 items-center gap-1 rounded-[8px] border border-blue-200 bg-blue-50 px-2.5 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-100"
                                                                >
                                                                    Buka Hub
                                                                    <ChevronRight className="h-3 w-3" />
                                                                </Link>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                <ReportTablePagination
                                    total={filteredProjects.length}
                                    page={page}
                                    pageSize={pageSize}
                                    onPageChange={setPage}
                                    onPageSizeChange={setPageSize}
                                />
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* MODAL: REKENING & KAS */}
            {accountModalOpen && (
                <ModalShell
                    title={editingAccount ? `Edit Rekening (${editingAccount.code})` : 'Tambah Rekening Bank / Kas'}
                    subtitle="Kelola sumber dana untuk termin klien, belanja, dan kas lapangan."
                    icon={Landmark}
                    iconClass="text-sky-600"
                    onClose={() => setAccountModalOpen(false)}
                    onSubmit={submitAccount}
                    submitLabel={editingAccount ? 'Simpan Perubahan' : 'Simpan Rekening'}
                    processing={accountForm.processing}
                >
                    <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                        {!editingAccount && (
                            <div>
                                <label className={LABEL_CLASS}>
                                    Tipe Akun <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <select
                                        value={accountForm.data.account_type}
                                        onChange={(e) =>
                                            accountForm.setData('account_type', e.target.value as 'bank' | 'petty_cash')
                                        }
                                        className={SELECT_CLASS}
                                    >
                                        <option value="bank">Rekening Bank (BNK-XXXX)</option>
                                        <option value="petty_cash">Kas Lapangan / Petty Cash (KAS-XXXX)</option>
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>
                        )}
                        <div>
                            <label className={LABEL_CLASS}>
                                Nama Rekening / Dompet <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={accountForm.data.name}
                                onChange={(e) => accountForm.setData('name', e.target.value)}
                                placeholder="Mis. Bank BNI CV RIM / Kas Lapangan Mandor"
                                className={INPUT_CLASS}
                            />
                        </div>
                        {accountForm.data.account_type === 'bank' && (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className={LABEL_CLASS}>Nama Bank</label>
                                    <input
                                        type="text"
                                        value={accountForm.data.bank_name}
                                        onChange={(e) => accountForm.setData('bank_name', e.target.value)}
                                        placeholder="BNI / BCA / Mandiri"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>No. Rekening</label>
                                    <input
                                        type="text"
                                        value={accountForm.data.account_number}
                                        onChange={(e) => accountForm.setData('account_number', e.target.value)}
                                        placeholder="1852963974"
                                        className={cn(INPUT_CLASS, 'font-mono')}
                                    />
                                </div>
                            </div>
                        )}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className={LABEL_CLASS}>Saldo Awal</label>
                                <RupiahInput
                                    allowNegative
                                    value={accountForm.data.opening_balance}
                                    onValueChange={(val) => accountForm.setData('opening_balance', val)}
                                    className={cn(INPUT_CLASS, 'font-num font-bold')}
                                />
                            </div>
                            <div>
                                <label className={LABEL_CLASS}>Alokasi Default</label>
                                <div className="relative">
                                    <select
                                        value={accountForm.data.project_id}
                                        onChange={(e) => accountForm.setData('project_id', e.target.value)}
                                        className={SELECT_CLASS}
                                    >
                                        <option value="">Umum / Kantor (CMPNY)</option>
                                        {projects.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.code} · {p.name}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>
                        </div>
                    </div>
                </ModalShell>
            )}

            {/* MODAL: SUPPLIER (FIXED: NO STRAY WORKER FIELDS) */}
            {supplierModalOpen && (
                <ModalShell
                    title={editingSupplier ? `Edit Supplier (${editingSupplier.code})` : 'Tambah Supplier / Vendor'}
                    subtitle="Lengkapi profil toko material, subkontraktor, atau vendor rental alat."
                    icon={Truck}
                    iconClass="text-amber-600"
                    onClose={() => setSupplierModalOpen(false)}
                    onSubmit={submitSupplier}
                    submitLabel={editingSupplier ? 'Simpan Perubahan' : 'Simpan Supplier'}
                    processing={supplierForm.processing}
                >
                    <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                        <div>
                            <label className={LABEL_CLASS}>
                                Nama Supplier / Toko <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={supplierForm.data.name}
                                onChange={(e) => supplierForm.setData('name', e.target.value)}
                                placeholder="TB Sinar Jaya / CV Subkon Baja"
                                className={INPUT_CLASS}
                            />
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className={LABEL_CLASS}>
                                    Kategori <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <select
                                        value={supplierForm.data.category}
                                        onChange={(e) => supplierForm.setData('category', e.target.value)}
                                        className={SELECT_CLASS}
                                    >
                                        {Object.entries(SUPPLIER_CATEGORY_LABELS).map(([k, label]) => (
                                            <option key={k} value={k}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>
                            <div>
                                <label className={LABEL_CLASS}>No. Telepon / WA</label>
                                <input
                                    type="text"
                                    value={supplierForm.data.phone}
                                    onChange={(e) => supplierForm.setData('phone', e.target.value)}
                                    placeholder="08xxxxxxxxxx"
                                    className={cn(INPUT_CLASS, 'font-num')}
                                />
                            </div>
                        </div>
                        <div>
                            <label className={LABEL_CLASS}>Contact Person</label>
                            <input
                                type="text"
                                value={supplierForm.data.contact_person}
                                onChange={(e) => supplierForm.setData('contact_person', e.target.value)}
                                placeholder="Nama sales / pemilik"
                                className={INPUT_CLASS}
                            />
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className={LABEL_CLASS}>Nama Bank</label>
                                <input
                                    type="text"
                                    value={supplierForm.data.bank_name}
                                    onChange={(e) => supplierForm.setData('bank_name', e.target.value)}
                                    placeholder="BCA / Mandiri / BRI"
                                    className={INPUT_CLASS}
                                />
                            </div>
                            <div>
                                <label className={LABEL_CLASS}>No. Rekening</label>
                                <input
                                    type="text"
                                    value={supplierForm.data.bank_account}
                                    onChange={(e) => supplierForm.setData('bank_account', e.target.value)}
                                    placeholder="1234567890"
                                    className={cn(INPUT_CLASS, 'font-mono')}
                                />
                            </div>
                        </div>
                        <div>
                            <label className={LABEL_CLASS}>Alamat</label>
                            <input
                                type="text"
                                value={supplierForm.data.address}
                                onChange={(e) => supplierForm.setData('address', e.target.value)}
                                placeholder="Alamat toko / gudang"
                                className={INPUT_CLASS}
                            />
                        </div>
                        <div>
                            <label className={LABEL_CLASS}>Catatan</label>
                            <textarea
                                rows={2}
                                value={supplierForm.data.notes}
                                onChange={(e) => supplierForm.setData('notes', e.target.value)}
                                placeholder="Keterangan tempo, kontak cadangan, dll."
                                className="w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3.5 py-2 text-[12.5px] text-slate-800 placeholder:text-slate-400 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                            />
                        </div>
                    </div>
                </ModalShell>
            )}

            {/* MODAL: MATERIAL */}
            {materialModalOpen && (
                <ModalShell
                    title={editingMaterial ? `Edit Material (${editingMaterial.code})` : 'Tambah Material & Item'}
                    subtitle="Standar nama, kategori, satuan, dan harga acuan untuk pembelian."
                    icon={Package}
                    iconClass="text-emerald-600"
                    onClose={() => setMaterialModalOpen(false)}
                    onSubmit={submitMaterial}
                    submitLabel={editingMaterial ? 'Simpan Perubahan' : 'Simpan Material'}
                    processing={materialForm.processing}
                >
                    <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                        <div>
                            <label className={LABEL_CLASS}>
                                Nama Material / Item <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={materialForm.data.name}
                                onChange={(e) => materialForm.setData('name', e.target.value)}
                                placeholder="Mis. Semen Portland 50kg / Besi 10mm SNI"
                                className={INPUT_CLASS}
                            />
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className={LABEL_CLASS}>
                                    Kategori <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    list="master-material-categories"
                                    value={materialForm.data.category}
                                    onChange={(e) => materialForm.setData('category', e.target.value)}
                                    placeholder="Struktur / Dinding / Finishing"
                                    className={INPUT_CLASS}
                                />
                                <datalist id="master-material-categories">
                                    {['Struktur', 'Dinding', 'Atap', 'Finishing', 'Plumbing', 'Elektrikal', 'Lainnya'].map(
                                        (c) => (
                                            <option key={c} value={c} />
                                        ),
                                    )}
                                </datalist>
                            </div>
                            <div>
                                <label className={LABEL_CLASS}>
                                    Satuan <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    list="master-material-units"
                                    value={materialForm.data.unit}
                                    onChange={(e) => materialForm.setData('unit', e.target.value)}
                                    placeholder="Sak / m³ / Batang / Dus"
                                    className={INPUT_CLASS}
                                />
                                <datalist id="master-material-units">
                                    {['Sak', 'm³', 'm²', 'Batang', 'Lembar', 'Dus', 'Pail', 'Kg', 'Pcs', 'Set', 'Ls'].map(
                                        (u) => (
                                            <option key={u} value={u} />
                                        ),
                                    )}
                                </datalist>
                            </div>
                        </div>
                        <div>
                            <label className={LABEL_CLASS}>Harga Acuan Standar</label>
                            <RupiahInput
                                min={0}
                                value={materialForm.data.default_price}
                                onValueChange={(val) => materialForm.setData('default_price', val)}
                                className={cn(INPUT_CLASS, 'font-num font-bold')}
                            />
                        </div>
                        <div>
                            <label className={LABEL_CLASS}>Catatan</label>
                            <textarea
                                rows={2}
                                value={materialForm.data.notes}
                                onChange={(e) => materialForm.setData('notes', e.target.value)}
                                placeholder="Spesifikasi atau merk acuan (opsional)"
                                className="w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3.5 py-2 text-[12.5px] text-slate-800 placeholder:text-slate-400 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                            />
                        </div>
                    </div>
                </ModalShell>
            )}

            {/* MODAL: PEKERJA */}
            {workerModalOpen && (
                <ModalShell
                    title={editingWorker ? `Edit Pekerja (${editingWorker.code})` : 'Tambah Pekerja / Tukang'}
                    subtitle="Profil pekerja lapangan, tarif harian, lembur, dan rekening payroll."
                    icon={HardHat}
                    iconClass="text-orange-600"
                    maxWidth="max-w-[620px]"
                    onClose={() => setWorkerModalOpen(false)}
                    onSubmit={submitWorker}
                    submitLabel={editingWorker ? 'Simpan Perubahan' : 'Simpan Pekerja'}
                    processing={workerForm.processing}
                >
                    <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                        <div>
                            <label className={LABEL_CLASS}>
                                Nama Lengkap <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={workerForm.data.name}
                                onChange={(e) => workerForm.setData('name', e.target.value)}
                                placeholder="Mis. Pak Dedi Supriadi"
                                className={INPUT_CLASS}
                            />
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className={LABEL_CLASS}>
                                    Jabatan <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <select
                                        value={workerForm.data.role_type}
                                        onChange={(e) => workerForm.setData('role_type', e.target.value)}
                                        className={SELECT_CLASS}
                                    >
                                        {Object.entries(WORKER_ROLE_LABELS).map(([k, label]) => (
                                            <option key={k} value={k}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>
                            <div>
                                <label className={LABEL_CLASS}>Keahlian</label>
                                <input
                                    type="text"
                                    value={workerForm.data.specialty}
                                    onChange={(e) => workerForm.setData('specialty', e.target.value)}
                                    placeholder="Keramik / Cat / Besi / Listrik"
                                    className={INPUT_CLASS}
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className={LABEL_CLASS}>
                                    Tarif Harian <span className="text-rose-500">*</span>
                                </label>
                                <RupiahInput
                                    min={0}
                                    required
                                    value={workerForm.data.daily_rate}
                                    onValueChange={(val) => workerForm.setData('daily_rate', val)}
                                    className={cn(INPUT_CLASS, 'font-num font-bold')}
                                />
                            </div>
                            <div>
                                <label className={LABEL_CLASS}>Tarif Lembur / Jam</label>
                                <RupiahInput
                                    min={0}
                                    value={workerForm.data.overtime_hourly_rate}
                                    onValueChange={(val) => workerForm.setData('overtime_hourly_rate', val)}
                                    className={cn(INPUT_CLASS, 'font-num font-bold')}
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className={LABEL_CLASS}>No. HP / WA</label>
                                <input
                                    type="text"
                                    value={workerForm.data.phone}
                                    onChange={(e) => workerForm.setData('phone', e.target.value)}
                                    placeholder="08xxxxxxxxxx"
                                    className={cn(INPUT_CLASS, 'font-num')}
                                />
                            </div>
                            <div>
                                <label className={LABEL_CLASS}>No. KTP (Opsional)</label>
                                <input
                                    type="text"
                                    value={workerForm.data.id_number}
                                    onChange={(e) => workerForm.setData('id_number', e.target.value)}
                                    placeholder="3273xxxxxxxxxxxx"
                                    className={cn(INPUT_CLASS, 'font-mono')}
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div>
                                <label className={LABEL_CLASS}>Siklus Gaji</label>
                                <div className="relative">
                                    <select
                                        value={workerForm.data.pay_cycle}
                                        onChange={(e) => workerForm.setData('pay_cycle', e.target.value)}
                                        className={SELECT_CLASS}
                                    >
                                        {Object.entries(PAY_CYCLE_LABELS).map(([k, label]) => (
                                            <option key={k} value={k}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>
                            <div>
                                <label className={LABEL_CLASS}>Status Kontrak</label>
                                <div className="relative">
                                    <select
                                        value={workerForm.data.employment_type}
                                        onChange={(e) => workerForm.setData('employment_type', e.target.value)}
                                        className={SELECT_CLASS}
                                    >
                                        {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([k, label]) => (
                                            <option key={k} value={k}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>
                            <div>
                                <label className={LABEL_CLASS}>Status PTKP</label>
                                <div className="relative">
                                    <select
                                        value={workerForm.data.ptkp_status}
                                        onChange={(e) => workerForm.setData('ptkp_status', e.target.value)}
                                        className={SELECT_CLASS}
                                    >
                                        <option value="">Belum diatur</option>
                                        {PTKP_OPTIONS.map((p) => (
                                            <option key={p} value={p}>
                                                {p}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                        <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                            Informasi Rekening Payroll &amp; Domisili
                        </p>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <input
                                type="text"
                                value={workerForm.data.bank_name}
                                onChange={(e) => workerForm.setData('bank_name', e.target.value)}
                                placeholder="Bank (BCA/BRI)"
                                className={INPUT_CLASS}
                            />
                            <input
                                type="text"
                                value={workerForm.data.bank_account}
                                onChange={(e) => workerForm.setData('bank_account', e.target.value)}
                                placeholder="No. Rekening"
                                className={cn(INPUT_CLASS, 'font-mono')}
                            />
                            <input
                                type="text"
                                value={workerForm.data.bank_account_holder}
                                onChange={(e) => workerForm.setData('bank_account_holder', e.target.value)}
                                placeholder="Atas Nama"
                                className={INPUT_CLASS}
                            />
                        </div>
                        <input
                            type="text"
                            value={workerForm.data.address}
                            onChange={(e) => workerForm.setData('address', e.target.value)}
                            placeholder="Alamat domisili pekerja"
                            className={INPUT_CLASS}
                        />
                        {editingWorker && (
                            <label className="flex cursor-pointer items-center justify-between rounded-[8px] border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                                <span className="text-xs font-semibold text-slate-700">Status Pekerja Aktif</span>
                                <input
                                    type="checkbox"
                                    checked={workerForm.data.is_active}
                                    onChange={(e) => workerForm.setData('is_active', e.target.checked)}
                                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                                />
                            </label>
                        )}
                    </div>
                </ModalShell>
            )}

            {/* MODAL: DETAIL PEKERJA */}
            {detailWorker && (
                <ModalShell
                    title={detailWorker.name}
                    subtitle={`${detailWorker.code} · ${WORKER_ROLE_LABELS[detailWorker.role_type] ?? detailWorker.role_type}`}
                    icon={HardHat}
                    iconClass="text-orange-600"
                    onClose={() => setDetailWorker(null)}
                >
                    <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4 text-xs shadow-2xs">
                        <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-[10px] border border-slate-200/70 bg-slate-50/70 p-3">
                                <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                                    Upah Standar
                                </p>
                                <p className="font-num mt-0.5 text-sm font-bold text-slate-900">
                                    {formatRp(detailWorker.daily_rate)}
                                </p>
                                <p className="text-[10.5px] text-slate-500">
                                    {PAY_CYCLE_LABELS[detailWorker.pay_cycle] ?? 'Per Hari'} · Lembur{' '}
                                    {formatRp(detailWorker.overtime_hourly_rate)}/jam
                                </p>
                            </div>
                            <div className="rounded-[10px] border border-slate-200/70 bg-slate-50/70 p-3">
                                <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                                    Penempatan Aktif
                                </p>
                                <div className="mt-1 flex flex-wrap gap-1">
                                    {detailWorker.active_project_codes?.length > 0 ? (
                                        detailWorker.active_project_codes.map((c) => (
                                            <span
                                                key={c}
                                                className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700"
                                            >
                                                {c}
                                            </span>
                                        ))
                                    ) : (
                                        <span className="text-slate-500">Standby (Belum ditugaskan)</span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 rounded-[10px] border border-slate-100 p-3.5">
                            <div>
                                <p className="text-[10px] font-semibold text-slate-400 uppercase">Status Kontrak</p>
                                <p className="mt-0.5 font-semibold text-slate-800">
                                    {EMPLOYMENT_TYPE_LABELS[detailWorker.employment_type] ?? 'Harian Lepas'}
                                </p>
                            </div>
                            <div>
                                <p className="text-[10px] font-semibold text-slate-400 uppercase">Status PTKP</p>
                                <p className="mt-0.5 font-semibold text-slate-800">
                                    {detailWorker.ptkp_status || 'Belum diatur'}
                                </p>
                            </div>
                            <div>
                                <p className="text-[10px] font-semibold text-slate-400 uppercase">Keahlian Utama</p>
                                <p className="mt-0.5 text-slate-700">{detailWorker.specialty || '—'}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-semibold text-slate-400 uppercase">No. Telepon / WA</p>
                                <p className="font-num mt-0.5 text-slate-700">{detailWorker.phone || '—'}</p>
                            </div>
                        </div>

                        <div className="rounded-[10px] border border-slate-200/70 bg-slate-50/70 p-3.5">
                            <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                Rekening Payroll
                            </p>
                            <p className="mt-1 font-semibold text-slate-800">
                                {detailWorker.bank_name || detailWorker.bank_account
                                    ? `${detailWorker.bank_name || 'Bank'} · ${detailWorker.bank_account || '-'}`
                                    : 'Belum ada data rekening'}
                            </p>
                            {detailWorker.bank_account_holder && (
                                <p className="text-[11px] text-slate-500">a.n. {detailWorker.bank_account_holder}</p>
                            )}
                        </div>

                        <div className="flex justify-end pt-1">
                            <button
                                type="button"
                                onClick={() => {
                                    const target = detailWorker;
                                    setDetailWorker(null);
                                    openEditWorker(target);
                                }}
                                className={PRIMARY_BTN_CLASS}
                            >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit Data Pekerja
                            </button>
                        </div>
                    </div>
                </ModalShell>
            )}

            {/* MODAL: ALAT */}
            {equipmentModalOpen && (
                <ModalShell
                    title={editingEquipment ? `Edit Alat (${editingEquipment.code})` : 'Tambah Alat & Equipment'}
                    subtitle="Katalog mesin, scaffolding, dan alat berat beserta tarif acuan."
                    icon={Wrench}
                    iconClass="text-cyan-600"
                    onClose={() => setEquipmentModalOpen(false)}
                    onSubmit={submitEquipment}
                    submitLabel={editingEquipment ? 'Simpan Perubahan' : 'Simpan Alat'}
                    processing={equipmentForm.processing}
                >
                    <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                        <div>
                            <label className={LABEL_CLASS}>
                                Nama Alat <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={equipmentForm.data.name}
                                onChange={(e) => equipmentForm.setData('name', e.target.value)}
                                placeholder="Mis. Molen Beton 350L / Scaffolding Set"
                                className={INPUT_CLASS}
                            />
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className={LABEL_CLASS}>
                                    Kategori <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <select
                                        value={equipmentForm.data.category}
                                        onChange={(e) => equipmentForm.setData('category', e.target.value)}
                                        className={SELECT_CLASS}
                                    >
                                        {EQUIPMENT_CATEGORIES.map((c) => (
                                            <option key={c} value={c}>
                                                {c}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>
                            <div>
                                <label className={LABEL_CLASS}>
                                    Satuan <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={equipmentForm.data.unit}
                                    onChange={(e) => equipmentForm.setData('unit', e.target.value)}
                                    placeholder="Unit / Set"
                                    className={INPUT_CLASS}
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label className={LABEL_CLASS}>Kepemilikan</label>
                                <div className="relative">
                                    <select
                                        value={equipmentForm.data.ownership_type}
                                        onChange={(e) => equipmentForm.setData('ownership_type', e.target.value)}
                                        className={SELECT_CLASS}
                                    >
                                        <option value="rental">Sewa / Vendor</option>
                                        <option value="owned">Milik Sendiri</option>
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>
                            <div>
                                <label className={LABEL_CLASS}>Tarif Acuan / Hari</label>
                                <RupiahInput
                                    min={0}
                                    value={equipmentForm.data.default_daily_rate}
                                    onValueChange={(val) => equipmentForm.setData('default_daily_rate', val)}
                                    className={cn(INPUT_CLASS, 'font-num font-bold')}
                                />
                            </div>
                        </div>
                        <div>
                            <label className={LABEL_CLASS}>Spesifikasi</label>
                            <input
                                type="text"
                                value={equipmentForm.data.specification}
                                onChange={(e) => equipmentForm.setData('specification', e.target.value)}
                                placeholder="Kapasitas, daya, dimensi..."
                                className={INPUT_CLASS}
                            />
                        </div>
                        <div>
                            <label className={LABEL_CLASS}>Catatan Tambahan</label>
                            <input
                                type="text"
                                value={equipmentForm.data.notes}
                                onChange={(e) => equipmentForm.setData('notes', e.target.value)}
                                placeholder="Keterangan kondisi atau lokasi penyimpanan"
                                className={INPUT_CLASS}
                            />
                        </div>
                    </div>
                </ModalShell>
            )}

            {/* MODAL: DETAIL ALAT */}
            {detailEquipment && (
                <ModalShell
                    title={detailEquipment.name}
                    subtitle={`${detailEquipment.code} · ${detailEquipment.ownership_type === 'owned' ? 'Milik Sendiri' : 'Sewa / Vendor'}`}
                    icon={Wrench}
                    iconClass="text-cyan-600"
                    maxWidth="max-w-[480px]"
                    onClose={() => setDetailEquipment(null)}
                >
                    <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4 text-xs shadow-2xs">
                        <div className="grid grid-cols-2 gap-3 rounded-[10px] border border-slate-200/70 bg-slate-50/70 p-3.5">
                            <div>
                                <p className="text-[10px] font-semibold text-slate-400 uppercase">Kategori</p>
                                <p className="mt-0.5 font-semibold text-slate-800">{detailEquipment.category}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-semibold text-slate-400 uppercase">Satuan</p>
                                <p className="mt-0.5 font-semibold text-slate-800">{detailEquipment.unit}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-semibold text-slate-400 uppercase">Tarif Acuan</p>
                                <p className="font-num mt-0.5 font-bold text-slate-900">
                                    {formatRp(detailEquipment.default_daily_rate)}/hr
                                </p>
                            </div>
                            <div>
                                <p className="text-[10px] font-semibold text-slate-400 uppercase">Riwayat Sewa</p>
                                <p className="font-num mt-0.5 font-semibold text-slate-800">
                                    {detailEquipment.rentals_count} transaksi
                                </p>
                            </div>
                        </div>
                        <div>
                            <p className="text-[10px] font-semibold text-slate-400 uppercase">Spesifikasi</p>
                            <p className="mt-0.5 text-slate-700">{detailEquipment.specification || '—'}</p>
                        </div>
                        {detailEquipment.notes && (
                            <div>
                                <p className="text-[10px] font-semibold text-slate-400 uppercase">Catatan Tambahan</p>
                                <p className="mt-0.5 text-slate-700">{detailEquipment.notes}</p>
                            </div>
                        )}
                        <div className="flex justify-end pt-1">
                            <button
                                type="button"
                                onClick={() => {
                                    const target = detailEquipment;
                                    setDetailEquipment(null);
                                    openEditEquipment(target);
                                }}
                                className={PRIMARY_BTN_CLASS}
                            >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit Alat
                            </button>
                        </div>
                    </div>
                </ModalShell>
            )}
        </ConstructionShell>
    );
}
