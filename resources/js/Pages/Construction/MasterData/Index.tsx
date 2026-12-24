import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    Building2,
    Edit3,
    FolderKanban,
    HardHat,
    Landmark,
    Package,
    Plus,
    Search,
    Sparkles,
    Trash2,
    Truck,
    Users,
    Wrench,
    X,
} from 'lucide-react';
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

type MasterSection = 'hub' | 'accounts' | 'suppliers' | 'materials' | 'equipments' | 'workers' | 'clients' | 'projects';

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

export default function ConstructionMasterDataIndex({
    accounts,
    suppliers,
    materials,
    equipments,
    workers,
    clients,
    projects,
}: Props) {
    const [section, setSection] = useState<MasterSection>('hub');
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('all');

    // Modals (Add & Edit)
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
    const [workerPlacementFilter, setWorkerPlacementFilter] = useState<'all' | 'assigned' | 'standby'>('all');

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

    const switchSection = (next: MasterSection) => {
        setSection(next);
        setSearchQuery('');
        setCategoryFilter('all');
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

    const hubCards: Array<{
        id: MasterSection;
        title: string;
        description: string;
        countLabel: string;
        codeHint: string;
        icon: typeof Truck;
        iconBg: string;
        iconText: string;
        lockedLabel?: string;
    }> = [
        {
            id: 'accounts',
            title: 'Rekening Bank & Kas',
            description: 'Rekening bank perusahaan & dompet kas lapangan (petty cash) dengan saldo awal.',
            countLabel: `${accounts.length} Akun`,
            codeHint: 'BNK / KAS',
            icon: Landmark,
            iconBg: 'bg-blue-50',
            iconText: 'text-blue-700',
        },
        {
            id: 'suppliers',
            title: 'Suppliers & Vendor',
            description: 'Direktori toko bangunan, vendor material, subkontraktor, & rental alat.',
            countLabel: `${suppliers.length} Supplier`,
            codeHint: 'SUP-NNN',
            icon: Truck,
            iconBg: 'bg-amber-50',
            iconText: 'text-amber-700',
        },
        {
            id: 'materials',
            title: 'Material & Item',
            description: 'Katalog standar material konstruksi, kategori, satuan, dan harga acuan.',
            countLabel: `${materials.length} Item`,
            codeHint: 'ITM-NNN',
            icon: Package,
            iconBg: 'bg-emerald-50',
            iconText: 'text-emerald-700',
        },
        {
            id: 'clients',
            title: 'Direktori Klien',
            description: 'Rekap pemilik proyek konstruksi, kontak WhatsApp, & total nilai kontrak.',
            countLabel: `${clients.length} Klien`,
            codeHint: 'OTOMATIS',
            icon: Users,
            iconBg: 'bg-indigo-50',
            iconText: 'text-indigo-700',
        },
        {
            id: 'projects',
            title: 'Arsip Proyek',
            description: 'Daftar master seluruh proyek konstruksi aktif, persiapan, maupun selesai.',
            countLabel: `${projects.length} Proyek`,
            codeHint: 'PRJ-NNN',
            icon: FolderKanban,
            iconBg: 'bg-slate-100',
            iconText: 'text-slate-700',
        },
        {
            id: 'workers',
            title: 'Pekerja & Tukang',
            description: 'Master Mandor, Tukang, Kenek, tarif harian & tarif lembur per keahlian.',
            countLabel: `${workers.length} Pekerja`,
            codeHint: 'WRK-NNN',
            icon: HardHat,
            iconBg: 'bg-orange-50',
            iconText: 'text-orange-700',
        },
        {
            id: 'equipments',
            title: 'Alat & Equipment',
            description: 'Katalog mesin, scaffolding, alat berat & daftar inventaris milik studio.',
            countLabel: `${equipments.length} Alat`,
            codeHint: 'ALT-NNN',
            icon: Wrench,
            iconBg: 'bg-cyan-50',
            iconText: 'text-cyan-700',
        },
    ];

    const sectionMeta: Record<
        Exclude<MasterSection, 'hub'>,
        { title: string; subtitle: string; addLabel?: string; onAdd?: () => void }
    > = {
        accounts: {
            title: 'Rekening Bank & Kas Lapangan',
            subtitle: 'Sumber dana utama untuk penerimaan termin klien, belanja material, & top-up kas lapangan.',
            addLabel: 'Tambah Rekening / Kas',
            onAdd: openCreateAccount,
        },
        suppliers: {
            title: 'Suppliers & Vendor',
            subtitle: 'Kelola toko material, subkontraktor, & vendor sewa alat yang dipakai di proyek.',
            addLabel: 'Tambah Supplier',
            onAdd: openCreateSupplier,
        },
        materials: {
            title: 'Material & Item',
            subtitle: 'Katalog material standar agar input nota pembelian lebih cepat dan rapi.',
            addLabel: 'Tambah Material',
            onAdd: openCreateMaterial,
        },
        equipments: {
            title: 'Alat & Equipment',
            subtitle: 'Master mesin, scaffolding, dan alat berat beserta spesifikasi & tarif sewa acuan.',
            addLabel: 'Tambah Alat',
            onAdd: openCreateEquipment,
        },
        workers: {
            title: 'Pekerja & Tukang',
            subtitle: 'Daftar master Mandor, Tukang, Kenek, dan tarif upah harian & lembur standar.',
            addLabel: 'Tambah Pekerja',
            onAdd: openCreateWorker,
        },
        clients: {
            title: 'Direktori Klien Konstruksi',
            subtitle: 'Tersinkron otomatis dari daftar proyek konstruksi yang berjalan.',
        },
        projects: {
            title: 'Arsip Master Proyek',
            subtitle: 'Ringkasan seluruh proyek lapangan RIM Konstruksi.',
        },
    };

    const needsStarterSeed =
        accounts.length === 0 ||
        suppliers.length === 0 ||
        materials.length === 0 ||
        workers.length === 0 ||
        equipments.length === 0;

    return (
        <ConstructionShell
            activeNav="master-data"
            headerActions={
                needsStarterSeed ? (
                    <button
                        type="button"
                        onClick={() =>
                            router.post(route('construction.master-data.seed'), {}, { preserveScroll: true })
                        }
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#C97A1A] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#B26A14]"
                    >
                        <Sparkles className="h-3.5 w-3.5" />
                        Isi Master Data Awal
                    </button>
                ) : null
            }
        >
            <Head title="Master Data — RIM Konstruksi" />

            {/* VIEW 1: HOLSITE-STYLE MASTER DATA HUB GRID */}
            {section === 'hub' ? (
                <div className="space-y-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <p className="text-[11px] font-semibold tracking-[0.14em] text-[#C97A1A] uppercase">
                                Data &amp; Referensi Utama
                            </p>
                            <h1 className="mt-0.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                                Master Data
                            </h1>
                            <p className="mt-0.5 text-xs text-slate-500">
                                Pilih salah satu kategori di bawah untuk melihat, mencari, menambah, atau mengedit data referensi konstruksi.
                            </p>
                        </div>
                    </div>

                    {/* Clean 3-Step Guide Strip for Admin */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                            <div className="flex items-start gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#12203B] text-amber-300">
                                    <Building2 className="h-4 w-4" />
                                </span>
                                <div>
                                    <p className="text-xs font-bold text-slate-900">
                                        Urutan Setup Awal untuk Admin Konstruksi
                                    </p>
                                    <p className="mt-0.5 text-[11.5px] text-slate-500">
                                        <span className="font-semibold text-slate-700">1. Rekening Bank &amp; Kas</span>{' '}
                                        →{' '}
                                        <span className="font-semibold text-slate-700">2. Suppliers</span> →{' '}
                                        <span className="font-semibold text-slate-700">3. Material &amp; Item</span>. Setelah terisi, input nota belanja &amp; termin klien tinggal pilih dari daftar.
                                    </p>
                                </div>
                            </div>
                            {needsStarterSeed && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        router.post(
                                            route('construction.master-data.seed'),
                                            {},
                                            { preserveScroll: true },
                                        )
                                    }
                                    className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#12203B] px-4 text-xs font-semibold text-white transition hover:bg-[#1B3158]"
                                >
                                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                                    Isi Otomatis Data Awal
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Master Data Card Grid (Holsite Pattern) */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {hubCards.map((card) => {
                            const Icon = card.icon;
                            const isLocked = Boolean(card.lockedLabel);
                            return (
                                <button
                                    key={card.id}
                                    type="button"
                                    disabled={isLocked}
                                    onClick={() => {
                                        if (!isLocked) {
                                            switchSection(card.id as MasterSection);
                                        }
                                    }}
                                    className={cn(
                                        'group flex flex-col justify-between rounded-2xl border p-5 text-left transition-all',
                                        isLocked
                                            ? 'cursor-not-allowed border-dashed border-slate-200 bg-slate-50/70 opacity-75'
                                            : 'border-slate-200/80 bg-white shadow-sm hover:-translate-y-0.5 hover:border-[#1B3158]/40 hover:shadow-md',
                                    )}
                                >
                                    <div>
                                        <div className="flex items-start justify-between gap-3">
                                            <span
                                                className={cn(
                                                    'flex h-11 w-11 items-center justify-center rounded-2xl',
                                                    card.iconBg,
                                                    card.iconText,
                                                )}
                                            >
                                                <Icon className="h-5 w-5" />
                                            </span>
                                            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                                                {card.codeHint}
                                            </span>
                                        </div>

                                        <h2 className="mt-4 text-base font-bold text-slate-900 group-hover:text-[#1B3158]">
                                            {card.title}
                                        </h2>
                                        <p className="mt-1 text-xs leading-relaxed text-slate-500">
                                            {card.description}
                                        </p>
                                    </div>

                                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
                                        {isLocked ? (
                                            <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-600">
                                                {card.lockedLabel}
                                            </span>
                                        ) : (
                                            <>
                                                <span className="font-num text-xs font-bold text-slate-800">
                                                    {card.countLabel}
                                                </span>
                                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B3158] transition group-hover:translate-x-0.5">
                                                    Kelola <ArrowRight className="h-3.5 w-3.5" />
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            ) : (
                /* VIEW 2: DEDICATED FULL-WIDTH SUB-VIEW (HOLSITE DETAIL TABLE PATTERN) */
                <div className="space-y-5">
                    {/* Breadcrumb Back + Quick Sub-Module Switcher */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => switchSection('hub')}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                Master Data
                            </button>
                            <div>
                                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                                    {sectionMeta[section].title}
                                </h1>
                                <p className="text-xs text-slate-500">{sectionMeta[section].subtitle}</p>
                            </div>
                        </div>

                        {sectionMeta[section].onAdd && (
                            <button
                                type="button"
                                onClick={sectionMeta[section].onAdd}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#12203B] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1B3158]"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                {sectionMeta[section].addLabel}
                            </button>
                        )}
                    </div>

                    {/* Quick Pills to jump between Master Data categories without going back */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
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
                                        'rounded-full px-3 py-1.5 text-xs font-semibold transition',
                                        section === pill.key
                                            ? 'bg-[#12203B] text-white'
                                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                                    )}
                                >
                                    {pill.label}
                                </button>
                            ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Cari kode atau nama..."
                                    className="h-8 w-52 rounded-full border border-slate-200 bg-slate-50/70 pr-3 pl-8 text-xs outline-none focus:border-[#1B3158] focus:bg-white"
                                />
                            </div>

                            {section === 'accounts' && (
                                <select
                                    value={categoryFilter}
                                    onChange={(e) => setCategoryFilter(e.target.value)}
                                    className="h-8 rounded-full border border-slate-200 bg-white px-3 text-xs"
                                >
                                    <option value="all">Semua Tipe</option>
                                    <option value="bank">Rekening Bank</option>
                                    <option value="petty_cash">Kas Lapangan</option>
                                </select>
                            )}

                            {section === 'suppliers' && (
                                <select
                                    value={categoryFilter}
                                    onChange={(e) => setCategoryFilter(e.target.value)}
                                    className="h-8 rounded-full border border-slate-200 bg-white px-3 text-xs"
                                >
                                    <option value="all">Semua Kategori</option>
                                    {Object.entries(SUPPLIER_CATEGORY_LABELS).map(([k, label]) => (
                                        <option key={k} value={k}>
                                            {label}
                                        </option>
                                    ))}
                                </select>
                            )}

                            {section === 'materials' && (
                                <select
                                    value={categoryFilter}
                                    onChange={(e) => setCategoryFilter(e.target.value)}
                                    className="h-8 rounded-full border border-slate-200 bg-white px-3 text-xs"
                                >
                                    <option value="all">Semua Kategori</option>
                                    {materialCategories.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                            )}

                            {section === 'equipments' && (
                                <select
                                    value={categoryFilter}
                                    onChange={(e) => setCategoryFilter(e.target.value)}
                                    className="h-8 rounded-full border border-slate-200 bg-white px-3 text-xs"
                                >
                                    <option value="all">Semua Kategori</option>
                                    {EQUIPMENT_CATEGORIES.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                            )}

                            {section === 'workers' && (
                                <>
                                    <select
                                        value={workerPlacementFilter}
                                        onChange={(e) =>
                                            setWorkerPlacementFilter(e.target.value as 'all' | 'assigned' | 'standby')
                                        }
                                        className="h-8 rounded-full border border-slate-200 bg-white px-3 text-xs"
                                    >
                                        <option value="all">Semua Penempatan</option>
                                        <option value="assigned">Aktif di Proyek</option>
                                        <option value="standby">Standby</option>
                                    </select>
                                    <select
                                        value={categoryFilter}
                                        onChange={(e) => setCategoryFilter(e.target.value)}
                                        className="h-8 rounded-full border border-slate-200 bg-white px-3 text-xs"
                                    >
                                        <option value="all">Semua Jabatan</option>
                                        {Object.entries(WORKER_ROLE_LABELS).map(([k, label]) => (
                                            <option key={k} value={k}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                </>
                            )}
                        </div>
                    </div>

                    {/* SUB-VIEW: ACCOUNTS */}
                    {section === 'accounts' && (
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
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
                                            <tr>
                                                <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                                                    Belum ada rekening atau kas. Klik <strong>+ Tambah Rekening / Kas</strong> di kanan atas.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredAccounts.map((acc) => (
                                                <tr key={acc.id} className="hover:bg-slate-50/70">
                                                    <td className="px-5 py-3.5 font-mono text-[11px] font-bold text-[#12203B]">
                                                        {acc.code}
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <p className="font-semibold text-slate-900">{acc.name}</p>
                                                        <p className="text-[11px] text-slate-400">
                                                            {acc.project_name
                                                                ? `Khusus Proyek: ${acc.project_name}`
                                                                : 'Umum / Perusahaan (CMPNY)'}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <span
                                                            className={cn(
                                                                'inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                                                                acc.account_type === 'petty_cash'
                                                                    ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                                                                    : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200',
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
                                                    <td className="px-5 py-3.5 text-right">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditAccount(acc)}
                                                                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                                                title="Edit Rekening"
                                                            >
                                                                <Edit3 className="h-3.5 w-3.5" />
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
                                                                className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                                                title="Hapus Rekening"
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
                        </div>
                    )}

                    {/* SUB-VIEW: SUPPLIERS */}
                    {section === 'suppliers' && (
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Kode</th>
                                            <th className="px-4 py-3">Nama Supplier / Vendor</th>
                                            <th className="px-4 py-3">Kategori</th>
                                            <th className="px-4 py-3">Contact Person</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-5 py-3 text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredSuppliers.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                                                    Belum ada supplier terdaftar. Klik <strong>+ Tambah Supplier</strong> di kanan atas.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredSuppliers.map((s) => (
                                                <tr key={s.id} className="hover:bg-slate-50/70">
                                                    <td className="px-5 py-3.5 font-mono text-[11px] font-bold text-[#12203B]">
                                                        {s.code}
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <p className="font-semibold text-slate-900">{s.name}</p>
                                                        {s.address && (
                                                            <p className="text-[11px] text-slate-400">{s.address}</p>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-700">
                                                            {SUPPLIER_CATEGORY_LABELS[s.category] ?? s.category}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-slate-600">
                                                        <p className="font-medium text-slate-800">
                                                            {s.contact_person || '—'}
                                                        </p>
                                                        {s.phone && (
                                                            <p className="font-num text-[11px] text-slate-400">{s.phone}</p>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                                                            Aktif
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditSupplier(s)}
                                                                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                                                title="Edit Supplier"
                                                            >
                                                                <Edit3 className="h-3.5 w-3.5" />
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
                                                                className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                                                title="Hapus Supplier"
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
                        </div>
                    )}

                    {/* SUB-VIEW: MATERIALS */}
                    {section === 'materials' && (
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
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
                                            <tr>
                                                <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                                                    Belum ada item material. Klik <strong>+ Tambah Material</strong> di kanan atas.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredMaterials.map((m) => (
                                                <tr key={m.id} className="hover:bg-slate-50/70">
                                                    <td className="px-5 py-3.5 font-mono text-[11px] font-bold text-[#12203B]">
                                                        {m.code}
                                                    </td>
                                                    <td className="px-4 py-3.5 font-semibold text-slate-900">
                                                        {m.name}
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-700">
                                                            {m.category}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-slate-600">{m.unit}</td>
                                                    <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                        {formatRp(m.default_price)}
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditMaterial(m)}
                                                                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                                                title="Edit Material"
                                                            >
                                                                <Edit3 className="h-3.5 w-3.5" />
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
                                                                className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                                                title="Hapus Material"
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
                        </div>
                    )}

                    {/* SUB-VIEW: CLIENTS */}
                    {section === 'clients' && (
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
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
                                            <tr>
                                                <td colSpan={4} className="px-5 py-12 text-center text-slate-400">
                                                    Belum ada data klien konstruksi. Data klien otomatis muncul setelah proyek dibuat.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredClients.map((c, i) => (
                                                <tr key={i} className="hover:bg-slate-50/70">
                                                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                                                        {c.name}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-slate-600">
                                                        <p className="font-num">{c.phone || '—'}</p>
                                                        {c.location && (
                                                            <p className="text-[11px] text-slate-400">{c.location}</p>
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
                        </div>
                    )}

                    {/* SUB-VIEW: PROJECTS ARCHIVE */}
                    {section === 'projects' && (
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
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
                                            <tr>
                                                <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                                                    Belum ada proyek konstruksi.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredProjects.map((p) => {
                                                const sm =
                                                    PROJECT_STATUS_META[p.status] ?? PROJECT_STATUS_META.ongoing;
                                                return (
                                                    <tr key={p.id} className="hover:bg-slate-50/70">
                                                        <td className="px-5 py-3.5 font-mono text-[11px] font-bold text-[#12203B]">
                                                            {p.code}
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <p className="font-semibold text-slate-900">{p.name}</p>
                                                            <p className="text-[11px] text-slate-400">
                                                                {p.client_name}
                                                                {p.location ? ` · ${p.location}` : ''}
                                                            </p>
                                                        </td>
                                                        <td className="px-4 py-3.5 text-slate-600">
                                                            {p.construction_type}
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <span
                                                                className={cn(
                                                                    'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                                                                    sm.badgeClass,
                                                                )}
                                                            >
                                                                <span className={cn('h-1.5 w-1.5 rounded-full', sm.dotClass)} />
                                                                {sm.label}
                                                            </span>
                                                        </td>
                                                        <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                            {formatRp(p.estimated_budget)}
                                                        </td>
                                                        <td className="px-5 py-3.5 text-right">
                                                            <Link
                                                                href={route('construction.projects.show', p.id)}
                                                                className="inline-flex items-center gap-1 rounded-full bg-[#12203B]/5 px-3 py-1 text-[11px] font-semibold text-[#12203B] hover:bg-[#12203B] hover:text-white"
                                                            >
                                                                Buka Hub
                                                            </Link>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                    {/* SUB-VIEW: EQUIPMENTS */}
                    {section === 'equipments' && (
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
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
                                            <tr>
                                                <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                                                    Belum ada data alat. Klik <strong>+ Tambah Alat</strong> di kanan atas.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredEquipments.map((eq) => (
                                                <tr
                                                    key={eq.id}
                                                    onClick={() => setDetailEquipment(eq)}
                                                    className="cursor-pointer hover:bg-slate-50/70"
                                                >
                                                    <td className="px-5 py-3.5 font-mono text-[11px] font-bold text-[#12203B]">
                                                        {eq.code}
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <p className="font-semibold text-slate-900">{eq.name}</p>
                                                        <p className="text-[10.5px] text-slate-400">
                                                            {eq.ownership_type === 'owned' ? 'Milik Sendiri' : 'Sewa / Vendor'} · {eq.rentals_count} riwayat
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <span className="rounded-full bg-cyan-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-cyan-800">
                                                            {eq.category}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-slate-600">{eq.unit}</td>
                                                    <td className="px-4 py-3.5 text-slate-500 max-w-xs truncate">
                                                        {eq.specification || '-'}
                                                    </td>
                                                    <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                        {formatRp(eq.default_daily_rate)}
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                                                        <div className="inline-flex items-center gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditEquipment(eq)}
                                                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                                            >
                                                                <Edit3 className="h-3.5 w-3.5" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    if (confirm(`Hapus alat ${eq.name} (${eq.code})?`)) {
                                                                        router.delete(route('construction.equipments.destroy', eq.id), {
                                                                            preserveScroll: true,
                                                                        });
                                                                    }
                                                                }}
                                                                className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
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
                        </div>
                    )}

                    {/* SUB-VIEW: WORKERS */}
                    {section === 'workers' && (
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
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
                                            <tr>
                                                <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                                                    Belum ada data pekerja. Klik <strong>+ Tambah Pekerja</strong> di kanan atas.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredWorkers.map((w) => {
                                                const initials = w.name
                                                    .split(/\s+/)
                                                    .slice(0, 2)
                                                    .map((p) => p[0]?.toUpperCase() || '')
                                                    .join('');
                                                return (
                                                    <tr
                                                        key={w.id}
                                                        onClick={() => setDetailWorker(w)}
                                                        className="cursor-pointer hover:bg-slate-50/70"
                                                    >
                                                        <td className="px-5 py-3.5 font-mono text-[11px] font-bold text-[#12203B]">
                                                            {w.code}
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <div className="flex items-center gap-2.5">
                                                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#12203B]/10 text-[10.5px] font-bold text-[#12203B]">
                                                                    {initials || 'WK'}
                                                                </span>
                                                                <div>
                                                                    <p className="font-semibold text-slate-900">{w.name}</p>
                                                                    <p className="text-[11px] text-slate-400">
                                                                        {[
                                                                            w.specialty,
                                                                            w.phone,
                                                                            w.ptkp_status ? `PTKP ${w.ptkp_status}` : null,
                                                                        ]
                                                                            .filter(Boolean)
                                                                            .join(' · ') || '-'}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-orange-800 ring-1 ring-orange-200">
                                                                {WORKER_ROLE_LABELS[w.role_type] ?? w.role_type}
                                                            </span>
                                                        </td>
                                                        <td className="font-num px-4 py-3.5 text-right">
                                                            <p className="font-bold text-slate-900">{formatRp(w.daily_rate)}</p>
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
                                                                            className="rounded-md bg-[#12203B] px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300"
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
                                                        <td className="px-4 py-3.5">
                                                            <span
                                                                className={cn(
                                                                    'rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                                    w.is_active
                                                                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                                                        : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200',
                                                                )}
                                                            >
                                                                {w.is_active ? 'Aktif' : 'Nonaktif'}
                                                            </span>
                                                        </td>
                                                        <td
                                                            className="px-5 py-3.5 text-right"
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
                                                            <div className="inline-flex items-center gap-1">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditWorker(w)}
                                                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                                                    title="Edit pekerja"
                                                                >
                                                                    <Edit3 className="h-3.5 w-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        if (confirm(`Hapus pekerja ${w.name} (${w.code})?`)) {
                                                                            router.delete(
                                                                                route('construction.workers.destroy', w.id),
                                                                                { preserveScroll: true },
                                                                            );
                                                                        }
                                                                    }}
                                                                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                                                                    title="Hapus pekerja"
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
                        </div>
                    )}

                </div>
            )}

            {/* MODAL: TAMBAH / EDIT REKENING & KAS */}
            {accountModalOpen && (
                <div
                    onClick={() => setAccountModalOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h2 className="text-sm font-bold text-slate-900">
                                {editingAccount
                                    ? `Edit Rekening (${editingAccount.code})`
                                    : 'Tambah Rekening Bank / Kas Lapangan'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setAccountModalOpen(false)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form onSubmit={submitAccount} className="space-y-3.5 p-6">
                            {!editingAccount && (
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tipe Akun *</label>
                                    <select
                                        value={accountForm.data.account_type}
                                        onChange={(e) =>
                                            accountForm.setData('account_type', e.target.value as 'bank' | 'petty_cash')
                                        }
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
                                    >
                                        <option value="bank">Rekening Bank (BNK-XXXX)</option>
                                        <option value="petty_cash">Kas Lapangan / Petty Cash (KAS-XXXX)</option>
                                    </select>
                                </div>
                            )}
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Nama Rekening / Dompet *</label>
                                <input
                                    type="text"
                                    required
                                    value={accountForm.data.name}
                                    onChange={(e) => accountForm.setData('name', e.target.value)}
                                    placeholder="Misal: Bank BNI CV RIM / Kas Lapangan Mandor"
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            {accountForm.data.account_type === 'bank' && (
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Nama Bank</label>
                                        <input
                                            type="text"
                                            value={accountForm.data.bank_name}
                                            onChange={(e) => accountForm.setData('bank_name', e.target.value)}
                                            placeholder="BNI / BCA / Mandiri"
                                            className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">No. Rekening</label>
                                        <input
                                            type="text"
                                            value={accountForm.data.account_number}
                                            onChange={(e) => accountForm.setData('account_number', e.target.value)}
                                            placeholder="1852963974"
                                            className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs"
                                        />
                                    </div>
                                </div>
                            )}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Saldo Awal (Rp)</label>
                                    <input
                                        type="number"
                                        value={accountForm.data.opening_balance}
                                        onChange={(e) =>
                                            accountForm.setData('opening_balance', Number(e.target.value || 0))
                                        }
                                        className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Alokasi Default</label>
                                    <select
                                        value={accountForm.data.project_id}
                                        onChange={(e) => accountForm.setData('project_id', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                                    >
                                        <option value="">Umum / Kantor (CMPNY)</option>
                                        {projects.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.code} · {p.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setAccountModalOpen(false)}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={accountForm.processing}
                                    className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                                >
                                    {editingAccount ? 'Simpan Perubahan' : 'Simpan Rekening'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: TAMBAH / EDIT SUPPLIER */}
            {supplierModalOpen && (
                <div
                    onClick={() => setSupplierModalOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h2 className="text-sm font-bold text-slate-900">
                                {editingSupplier ? `Edit Supplier (${editingSupplier.code})` : 'Tambah Supplier / Vendor'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setSupplierModalOpen(false)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form onSubmit={submitSupplier} className="space-y-3.5 p-6">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Nama Supplier / Toko *</label>
                                <input
                                    type="text"
                                    required
                                    value={supplierForm.data.name}
                                    onChange={(e) => supplierForm.setData('name', e.target.value)}
                                    placeholder="TB Sinar Jaya / CV Subkon Baja"
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Kategori *</label>
                                    <select
                                        value={supplierForm.data.category}
                                        onChange={(e) => supplierForm.setData('category', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                                    >
                                        {Object.entries(SUPPLIER_CATEGORY_LABELS).map(([k, label]) => (
                                            <option key={k} value={k}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">No. Telepon / WA</label>
                                    <input
                                        type="text"
                                        value={supplierForm.data.phone}
                                        onChange={(e) => supplierForm.setData('phone', e.target.value)}
                                        placeholder="08xxxxxxxxxx"
                                        className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Contact Person</label>
                                    <input
                                        type="text"
                                        value={supplierForm.data.contact_person}
                                        onChange={(e) => supplierForm.setData('contact_person', e.target.value)}
                                        placeholder="Nama sales / pemilik"
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">No. Rekening (Opsional)</label>
                                    <input
                                        type="text"
                                        value={supplierForm.data.bank_account}
                                        onChange={(e) => supplierForm.setData('bank_account', e.target.value)}
                                        placeholder="BCA 1234567890"
                                        className="font-mono mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Siklus Gaji</label>
                                    <select
                                        value={workerForm.data.pay_cycle}
                                        onChange={(e) => workerForm.setData('pay_cycle', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                    >
                                        {Object.entries(PAY_CYCLE_LABELS).map(([k, label]) => (
                                            <option key={k} value={k}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Status Kontrak</label>
                                    <select
                                        value={workerForm.data.employment_type}
                                        onChange={(e) => workerForm.setData('employment_type', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                    >
                                        {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([k, label]) => (
                                            <option key={k} value={k}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Status PTKP</label>
                                    <select
                                        value={workerForm.data.ptkp_status}
                                        onChange={(e) => workerForm.setData('ptkp_status', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                    >
                                        <option value="">Belum diatur</option>
                                        {PTKP_OPTIONS.map((p) => (
                                            <option key={p} value={p}>
                                                {p}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2.5">
                                <p className="text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    Informasi Rekening Payroll (Opsional)
                                </p>
                                <div className="grid grid-cols-3 gap-2.5">
                                    <input
                                        type="text"
                                        value={workerForm.data.bank_name}
                                        onChange={(e) => workerForm.setData('bank_name', e.target.value)}
                                        placeholder="Bank (BCA/BRI)"
                                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                                    />
                                    <input
                                        type="text"
                                        value={workerForm.data.bank_account}
                                        onChange={(e) => workerForm.setData('bank_account', e.target.value)}
                                        placeholder="No. Rekening"
                                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs"
                                    />
                                    <input
                                        type="text"
                                        value={workerForm.data.bank_account_holder}
                                        onChange={(e) => workerForm.setData('bank_account_holder', e.target.value)}
                                        placeholder="Atas Nama"
                                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Alamat</label>
                                <input
                                    type="text"
                                    value={supplierForm.data.address}
                                    onChange={(e) => supplierForm.setData('address', e.target.value)}
                                    placeholder="Alamat toko / gudang"
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setSupplierModalOpen(false)}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={supplierForm.processing}
                                    className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                                >
                                    {editingSupplier ? 'Simpan Perubahan' : 'Simpan Supplier'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: TAMBAH / EDIT MATERIAL */}
            {materialModalOpen && (
                <div
                    onClick={() => setMaterialModalOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h2 className="text-sm font-bold text-slate-900">
                                {editingMaterial ? `Edit Material (${editingMaterial.code})` : 'Tambah Material & Item'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setMaterialModalOpen(false)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form onSubmit={submitMaterial} className="space-y-3.5 p-6">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Nama Material / Item *</label>
                                <input
                                    type="text"
                                    required
                                    value={materialForm.data.name}
                                    onChange={(e) => materialForm.setData('name', e.target.value)}
                                    placeholder="Misal: Semen Portland 50kg / Besi 10mm SNI"
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Kategori *</label>
                                    <input
                                        type="text"
                                        required
                                        list="master-material-categories"
                                        value={materialForm.data.category}
                                        onChange={(e) => materialForm.setData('category', e.target.value)}
                                        placeholder="Struktur / Dinding / Finishing"
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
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
                                    <label className="text-xs font-semibold text-slate-700">Satuan *</label>
                                    <input
                                        type="text"
                                        required
                                        list="master-material-units"
                                        value={materialForm.data.unit}
                                        onChange={(e) => materialForm.setData('unit', e.target.value)}
                                        placeholder="Sak / m³ / Batang / Dus"
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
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
                                <label className="text-xs font-semibold text-slate-700">Harga Acuan Standar (Rp)</label>
                                <input
                                    type="number"
                                    min={0}
                                    value={materialForm.data.default_price}
                                    onChange={(e) =>
                                        materialForm.setData('default_price', Number(e.target.value || 0))
                                    }
                                    className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
                                />
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setMaterialModalOpen(false)}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={materialForm.processing}
                                    className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                                >
                                    {editingMaterial ? 'Simpan Perubahan' : 'Simpan Material'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: TAMBAH / EDIT PEKERJA */}
            {workerModalOpen && (
                <div
                    onClick={() => setWorkerModalOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h2 className="text-sm font-bold text-slate-900">
                                {editingWorker ? `Edit Pekerja (${editingWorker.code})` : 'Tambah Pekerja / Tukang'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setWorkerModalOpen(false)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form onSubmit={submitWorker} className="space-y-3.5 p-6">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Nama Lengkap *</label>
                                <input
                                    type="text"
                                    required
                                    value={workerForm.data.name}
                                    onChange={(e) => workerForm.setData('name', e.target.value)}
                                    placeholder="Misal: Pak Dedi Supriadi"
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Jabatan *</label>
                                    <select
                                        value={workerForm.data.role_type}
                                        onChange={(e) => workerForm.setData('role_type', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                                    >
                                        {Object.entries(WORKER_ROLE_LABELS).map(([k, label]) => (
                                            <option key={k} value={k}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Keahlian</label>
                                    <input
                                        type="text"
                                        value={workerForm.data.specialty}
                                        onChange={(e) => workerForm.setData('specialty', e.target.value)}
                                        placeholder="Keramik / Cat / Besi / Listrik"
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tarif Harian (Rp) *</label>
                                    <input
                                        type="number"
                                        min={0}
                                        required
                                        value={workerForm.data.daily_rate}
                                        onChange={(e) => workerForm.setData('daily_rate', Number(e.target.value || 0))}
                                        className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tarif Lembur / Jam (Rp)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={workerForm.data.overtime_hourly_rate}
                                        onChange={(e) =>
                                            workerForm.setData('overtime_hourly_rate', Number(e.target.value || 0))
                                        }
                                        className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">No. HP / WA</label>
                                    <input
                                        type="text"
                                        value={workerForm.data.phone}
                                        onChange={(e) => workerForm.setData('phone', e.target.value)}
                                        placeholder="08xxxxxxxxxx"
                                        className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">No. KTP (Opsional)</label>
                                    <input
                                        type="text"
                                        value={workerForm.data.id_number}
                                        onChange={(e) => workerForm.setData('id_number', e.target.value)}
                                        placeholder="3273xxxxxxxxxxxx"
                                        className="font-mono mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Siklus Gaji</label>
                                    <select
                                        value={workerForm.data.pay_cycle}
                                        onChange={(e) => workerForm.setData('pay_cycle', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                    >
                                        {Object.entries(PAY_CYCLE_LABELS).map(([k, label]) => (
                                            <option key={k} value={k}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Status Kontrak</label>
                                    <select
                                        value={workerForm.data.employment_type}
                                        onChange={(e) => workerForm.setData('employment_type', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                    >
                                        {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([k, label]) => (
                                            <option key={k} value={k}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Status PTKP</label>
                                    <select
                                        value={workerForm.data.ptkp_status}
                                        onChange={(e) => workerForm.setData('ptkp_status', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                    >
                                        <option value="">Belum diatur</option>
                                        {PTKP_OPTIONS.map((p) => (
                                            <option key={p} value={p}>
                                                {p}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2.5">
                                <p className="text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    Informasi Rekening Payroll (Opsional)
                                </p>
                                <div className="grid grid-cols-3 gap-2.5">
                                    <input
                                        type="text"
                                        value={workerForm.data.bank_name}
                                        onChange={(e) => workerForm.setData('bank_name', e.target.value)}
                                        placeholder="Bank (BCA/BRI)"
                                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                                    />
                                    <input
                                        type="text"
                                        value={workerForm.data.bank_account}
                                        onChange={(e) => workerForm.setData('bank_account', e.target.value)}
                                        placeholder="No. Rekening"
                                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs"
                                    />
                                    <input
                                        type="text"
                                        value={workerForm.data.bank_account_holder}
                                        onChange={(e) => workerForm.setData('bank_account_holder', e.target.value)}
                                        placeholder="Atas Nama"
                                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Alamat</label>
                                <input
                                    type="text"
                                    value={workerForm.data.address}
                                    onChange={(e) => workerForm.setData('address', e.target.value)}
                                    placeholder="Alamat domisili pekerja"
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            {editingWorker && (
                                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                                    <span className="text-xs font-semibold text-slate-700">Status Pekerja Aktif</span>
                                    <input
                                        type="checkbox"
                                        checked={workerForm.data.is_active}
                                        onChange={(e) => workerForm.setData('is_active', e.target.checked)}
                                        className="h-4 w-4 rounded border-slate-300 text-[#12203B]"
                                    />
                                </div>
                            )}
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setWorkerModalOpen(false)}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={workerForm.processing}
                                    className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                                >
                                    {editingWorker ? 'Simpan Perubahan' : 'Simpan Pekerja'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: DETAIL PEKERJA (HOLSITE STYLE) */}
            {detailWorker && (
                <div
                    onClick={() => setDetailWorker(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#12203B] text-xs font-bold text-amber-300">
                                    {detailWorker.name
                                        .split(/\s+/)
                                        .slice(0, 2)
                                        .map((p) => p[0]?.toUpperCase() || '')
                                        .join('')}
                                </span>
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">{detailWorker.name}</h2>
                                    <p className="font-mono text-[11px] text-slate-500">
                                        {detailWorker.code} · {WORKER_ROLE_LABELS[detailWorker.role_type] ?? detailWorker.role_type}
                                    </p>
                                </div>
                            </div>
                            <button type="button" onClick={() => setDetailWorker(null)} className="text-slate-400">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <div className="space-y-4 p-6 text-xs">
                            <div className="grid grid-cols-2 gap-3">
                                <div className="rounded-xl bg-slate-50 p-3">
                                    <p className="text-[10px] font-semibold text-slate-400 uppercase">Upah Standar</p>
                                    <p className="font-num mt-0.5 text-sm font-bold text-slate-900">
                                        {formatRp(detailWorker.daily_rate)}
                                    </p>
                                    <p className="text-[10.5px] text-slate-500">
                                        {PAY_CYCLE_LABELS[detailWorker.pay_cycle] ?? 'Per Hari'} · Lembur{' '}
                                        {formatRp(detailWorker.overtime_hourly_rate)}/jam
                                    </p>
                                </div>
                                <div className="rounded-xl bg-slate-50 p-3">
                                    <p className="text-[10px] font-semibold text-slate-400 uppercase">Penempatan Aktif</p>
                                    <div className="mt-1 flex flex-wrap gap-1">
                                        {detailWorker.active_project_codes?.length > 0 ? (
                                            detailWorker.active_project_codes.map((c) => (
                                                <span
                                                    key={c}
                                                    className="rounded-md bg-[#12203B] px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300"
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

                            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 p-3.5">
                                <div>
                                    <p className="text-[10px] font-semibold text-slate-400 uppercase">Status Kontrak</p>
                                    <p className="mt-0.5 font-semibold text-slate-800">
                                        {EMPLOYMENT_TYPE_LABELS[detailWorker.employment_type] ?? 'Harian Lepas'}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-semibold text-slate-400 uppercase">Status PTKP (PPh 21)</p>
                                    <p className="mt-0.5 font-semibold text-slate-800">
                                        {detailWorker.ptkp_status || 'Belum diatur'}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-semibold text-slate-400 uppercase">Keahlian Utama</p>
                                    <p className="mt-0.5 text-slate-700">{detailWorker.specialty || '-'}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-semibold text-slate-400 uppercase">No. Telepon / WA</p>
                                    <p className="font-num mt-0.5 text-slate-700">{detailWorker.phone || '-'}</p>
                                </div>
                            </div>

                            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                                <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                    Informasi Payroll &amp; Rekening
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

                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setDetailWorker(null)}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Tutup
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const target = detailWorker;
                                        setDetailWorker(null);
                                        openEditWorker(target);
                                    }}
                                    className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                                >
                                    Edit Data Pekerja
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: TAMBAH / EDIT ALAT */}
            {equipmentModalOpen && (
                <div
                    onClick={() => setEquipmentModalOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h2 className="text-sm font-bold text-slate-900">
                                {editingEquipment ? `Edit Alat (${editingEquipment.code})` : 'Tambah Alat & Equipment'}
                            </h2>
                            <button type="button" onClick={() => setEquipmentModalOpen(false)} className="text-slate-400">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form onSubmit={submitEquipment} className="space-y-3.5 p-6">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Nama Alat *</label>
                                <input
                                    type="text"
                                    required
                                    value={equipmentForm.data.name}
                                    onChange={(e) => equipmentForm.setData('name', e.target.value)}
                                    placeholder="Misal: Molen Beton 350L / Scaffolding Set"
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Kategori *</label>
                                    <select
                                        value={equipmentForm.data.category}
                                        onChange={(e) => equipmentForm.setData('category', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                                    >
                                        {EQUIPMENT_CATEGORIES.map((c) => (
                                            <option key={c} value={c}>{c}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Satuan *</label>
                                    <input
                                        type="text"
                                        required
                                        value={equipmentForm.data.unit}
                                        onChange={(e) => equipmentForm.setData('unit', e.target.value)}
                                        placeholder="Unit / Set"
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Kepemilikan</label>
                                    <select
                                        value={equipmentForm.data.ownership_type}
                                        onChange={(e) => equipmentForm.setData('ownership_type', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                                    >
                                        <option value="rental">Sewa / Vendor</option>
                                        <option value="owned">Milik Sendiri</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tarif Acuan / Hari (Rp)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={equipmentForm.data.default_daily_rate}
                                        onChange={(e) => equipmentForm.setData('default_daily_rate', Number(e.target.value || 0))}
                                        className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Spesifikasi</label>
                                <input
                                    type="text"
                                    value={equipmentForm.data.specification}
                                    onChange={(e) => equipmentForm.setData('specification', e.target.value)}
                                    placeholder="Kapasitas, daya, dimensi..."
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Catatan Tambahan</label>
                                <input
                                    type="text"
                                    value={equipmentForm.data.notes}
                                    onChange={(e) => equipmentForm.setData('notes', e.target.value)}
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setEquipmentModalOpen(false)}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={equipmentForm.processing}
                                    className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                                >
                                    {editingEquipment ? 'Simpan Perubahan' : 'Simpan Alat'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: DETAIL ALAT */}
            {detailEquipment && (
                <div
                    onClick={() => setDetailEquipment(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <div>
                                <h2 className="text-sm font-bold text-slate-900">{detailEquipment.name}</h2>
                                <p className="font-mono text-[11px] text-slate-500">{detailEquipment.code}</p>
                            </div>
                            <button type="button" onClick={() => setDetailEquipment(null)} className="text-slate-400">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <div className="space-y-3 p-6 text-xs">
                            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5">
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
                                <p className="mt-0.5 text-slate-700">{detailEquipment.specification || '-'}</p>
                            </div>
                            {detailEquipment.notes && (
                                <div>
                                    <p className="text-[10px] font-semibold text-slate-400 uppercase">Catatan Tambahan</p>
                                    <p className="mt-0.5 text-slate-700">{detailEquipment.notes}</p>
                                </div>
                            )}
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setDetailEquipment(null)}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Tutup
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const target = detailEquipment;
                                        setDetailEquipment(null);
                                        openEditEquipment(target);
                                    }}
                                    className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white"
                                >
                                    Edit Alat
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </ConstructionShell>
    );
}
