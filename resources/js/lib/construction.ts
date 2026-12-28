export const formatRp = (val: number | null | undefined): string =>
    `Rp ${Math.round(Number(val ?? 0)).toLocaleString('id-ID')}`;

export const formatCompactRp = (val: number | null | undefined): string => {
    const n = Number(val ?? 0);
    const abs = Math.abs(n);
    const sign = n < 0 ? '-' : '';
    if (abs >= 1_000_000_000_000) {
        return `${sign}Rp ${(abs / 1_000_000_000_000).toFixed(2).replace(/\.00$/, '')} T`;
    }
    if (abs >= 1_000_000_000) {
        return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2).replace(/\.00$/, '')} M`;
    }
    if (abs >= 1_000_000) {
        return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')} Jt`;
    }
    if (abs >= 1_000) {
        return `${sign}Rp ${Math.round(abs / 1_000)} Rb`;
    }
    return `${sign}Rp ${Math.round(abs).toLocaleString('id-ID')}`;
};

export const PROJECT_STATUS_META: Record<
    string,
    { label: string; badgeClass: string; dotClass: string }
> = {
    planning: {
        label: 'Persiapan',
        badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
        dotClass: 'bg-sky-500',
    },
    ongoing: {
        label: 'Sedang Berjalan',
        badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
        dotClass: 'bg-emerald-500',
    },
    review: {
        label: 'Inspeksi / BAST',
        badgeClass: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
        dotClass: 'bg-amber-500',
    },
    retention: {
        label: 'Masa Retensi',
        badgeClass: 'bg-purple-50 text-purple-700 ring-1 ring-purple-200',
        dotClass: 'bg-purple-500',
    },
    done_unpaid: {
        label: 'Menunggu Pelunasan',
        badgeClass: 'bg-orange-50 text-orange-800 ring-1 ring-orange-200',
        dotClass: 'bg-orange-500',
    },
    on_hold: {
        label: 'Ditunda',
        badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
        dotClass: 'bg-rose-500',
    },
    done: {
        label: 'Selesai',
        badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
        dotClass: 'bg-slate-500',
    },
};

export const PAYMENT_STATUS_META: Record<string, { label: string; badgeClass: string }> = {
    unpaid: {
        label: 'Belum Bayar',
        badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
    },
    partial: {
        label: 'Sebagian',
        badgeClass: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    },
    paid: {
        label: 'Lunas',
        badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    },
};

export const DEBT_CATEGORY_LABELS: Record<string, string> = {
    supplier: 'Hutang Supplier',
    subkon: 'Hutang Subkon',
    sewa_alat: 'Sewa Alat',
    pinjaman: 'Cicilan / Pinjaman',
    lainnya: 'Lainnya',
};

export const EXPENSE_CATEGORY_META: Array<{
    key: string;
    label: string;
    barClass: string;
}> = [
    { key: 'pembelian_material', label: 'Pembelian Material', barClass: 'bg-[#1E3A5F]' },
    { key: 'gaji_upah', label: 'Gaji & Upah', barClass: 'bg-emerald-600' },
    { key: 'subkon', label: 'Pekerjaan Subkon', barClass: 'bg-amber-500' },
    { key: 'sewa_alat', label: 'Sewa Alat', barClass: 'bg-sky-600' },
    { key: 'kasbon', label: 'Kasbon Pekerja', barClass: 'bg-purple-500' },
    { key: 'operasional', label: 'Operasional', barClass: 'bg-slate-500' },
    { key: 'lainnya', label: 'Lainnya', barClass: 'bg-slate-300' },
];

export const WORKER_ROLE_LABELS: Record<string, string> = {
    mandor: 'Mandor',
    tukang: 'Tukang',
    kenek: 'Kenek / Pembantu',
    operator: 'Operator Alat',
    pengawas: 'Pengawas Lapangan',
    arsitek: 'Arsitek / Drafter',
    admin_proyek: 'Admin Proyek',
    lainnya: 'Lainnya',
};

export const PAY_CYCLE_LABELS: Record<string, string> = {
    daily: 'Per Hari',
    monthly: 'Per Bulan',
};

export const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
    harian: 'Harian Lepas',
    tetap: 'Pekerja Tetap',
    kontrak: 'Kontrak Proyek',
};

export const PTKP_OPTIONS = ['TK/0', 'TK/1', 'TK/2', 'TK/3', 'K/0', 'K/1', 'K/2', 'K/3'];

export const ATTENDANCE_STATUS_META: Record<
    string,
    { label: string; shortLabel: string; badgeClass: string; activeBtnClass: string }
> = {
    present: {
        label: 'Hadir Penuh',
        shortLabel: 'Hadir',
        badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
        activeBtnClass: 'bg-emerald-600 text-white shadow-xs',
    },
    half_day: {
        label: 'Setengah Hari',
        shortLabel: '½ Hari',
        badgeClass: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
        activeBtnClass: 'bg-amber-500 text-white shadow-xs',
    },
    sick: {
        label: 'Sakit',
        shortLabel: 'Sakit',
        badgeClass: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200',
        activeBtnClass: 'bg-violet-600 text-white shadow-xs',
    },
    permit: {
        label: 'Izin',
        shortLabel: 'Izin',
        badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
        activeBtnClass: 'bg-sky-600 text-white shadow-xs',
    },
    absent: {
        label: 'Alpa / Tidak Hadir',
        shortLabel: 'Alpa',
        badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
        activeBtnClass: 'bg-rose-600 text-white shadow-xs',
    },
};

export const WEATHER_META: Record<string, { label: string; badgeClass: string }> = {
    cerah: {
        label: 'Cerah',
        badgeClass: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    },
    berawan: {
        label: 'Berawan',
        badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
    },
    hujan_ringan: {
        label: 'Hujan Ringan',
        badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
    },
    hujan_deras: {
        label: 'Hujan Deras',
        badgeClass: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
    },
};

export const EQUIPMENT_CATEGORIES = [
    'Alat Ringan',
    'Alat Berat',
    'Scaffolding & Perancah',
    'Mesin & Generator',
    'Kendaraan & Angkut',
    'Lainnya',
];

export const SUBCONTRACT_TYPE_LABELS: Record<string, string> = {
    borongan: 'Borongan',
    volume: 'Harga Satuan / Volume',
    lumpsum: 'Lump Sum',
};

export const RENTAL_UNIT_LABELS: Record<string, string> = {
    hour: 'Jam',
    day: 'Hari',
    week: 'Minggu',
    month: 'Bulan',
};
