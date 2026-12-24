import { useEffect, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';
import {
    AlertTriangle,
    Building2,
    Camera,
    Clock,
    Fingerprint,
    HardHat,
    Laptop,
    LogIn,
    LogOut,
    MapPin,
    Navigation,
    RefreshCw,
    Timer,
    X,
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/Components/ui/select';
import { useOfficeGps } from '@/lib/geolocation';
import { CameraCaptureModal } from '@/Components/CameraCaptureModal';
import { cn } from '@/lib/utils';
import { formatClock, formatCooldown, formatDuration, useAttendance, type AttendanceMode } from './attendance-context';

export function AttendanceWidget() {
    const {
        auth,
        officeSetting,
        siteVisitProjects = [],
        todayUnfinishedDailyTasks = [],
    } = usePage<
        PageProps & {
            officeSetting?: {
                office_name: string;
                latitude: number;
                longitude: number;
                radius_meters: number;
            };
        }
    >().props;
    const isFieldWorker = auth?.workType === 'lapangan';
    const targetWorkHours = auth?.targetWorkHours ?? (isFieldWorker ? 8 : 9);
    const targetWorkMinutes = auth?.todayAttendance?.target_work_minutes ?? auth?.targetWorkMinutes ?? targetWorkHours * 60;
    const TARGET_MS = targetWorkMinutes * 60 * 1000;
    const toItem = (p: (typeof siteVisitProjects)[number]) => ({
        value: String(p.id),
        label: p.location ? `${p.name} (${p.location})` : p.name,
    });
    const fieldProjectItems = siteVisitProjects.filter((p) => p.group === 'lapangan').map(toItem);
    const planningProjectItems = siteVisitProjects.filter((p) => p.group === 'perencanaan').map(toItem);
    const projectItems = [...fieldProjectItems, ...planningProjectItems];
    const gps = useOfficeGps(
        Number(officeSetting?.latitude ?? -6.2087634),
        Number(officeSetting?.longitude ?? 106.845599),
        officeSetting?.radius_meters ?? 100,
    );
    const radiusMeters = officeSetting?.radius_meters ?? 100;
    const officeName = officeSetting?.office_name ?? 'RIM Studio Arsitektur';

    const unclosedPast = auth?.unclosedPastAttendance;
    const todayOvertime = auth?.todayOvertime ?? null;
    const activeOvertime = auth?.activeOvertime ?? null;
    const hasLeaveToday = auth?.hasLeaveToday ?? false;
    const todayHoliday = auth?.todayHoliday ?? null;
    const approvedWfhToday = auth?.approvedWfhToday ?? null;
    const todayLatePermit = auth?.todayLatePermit ?? null;
    const isApprovedAccumulateLate =
        todayLatePermit?.status === 'approved' && todayLatePermit.late_compensation_mode === 'accumulate';
    const isApprovedExcusedLate =
        todayLatePermit?.status === 'approved' && todayLatePermit.late_compensation_mode === 'excused';
    const canUseWfh = !!approvedWfhToday || auth?.todayAttendance?.mode === 'wfh';
    const hasCompletedOvertimeToday = !!todayOvertime && todayOvertime.status !== 'active';

    const {
        mode,
        setMode,
        checkedInAt,
        effectiveCheckedInAt,
        checkedOutAt,
        elapsedMs,
        cooldownRemainingSeconds,
        checkIn,
        checkOut,
        siteProject,
        setSiteProject,
    } = useAttendance();
    const isWorking = !!checkedInAt && !checkedOutAt;
    const isHolidayLocked = !!todayHoliday && !isWorking;
    const isLockedDay =
        isHolidayLocked ||
        ['ganti_hari', 'izin', 'cuti', 'sakit'].includes(auth?.todayAttendance?.status ?? '') ||
        hasLeaveToday;
    const [photoUrl, setPhotoUrl] = useState<string | null>(null);
    const [photoFile, setPhotoFile] = useState<File | null>(null);
    const [cameraOpen, setCameraOpen] = useState(false);
    const [siteNotes, setSiteNotes] = useState(auth?.todayAttendance?.notes ?? '');
    const [earlyCheckoutModal, setEarlyCheckoutModal] = useState(false);

    useEffect(() => {
        if (auth?.todayAttendance?.notes != null) {
            setSiteNotes(auth.todayAttendance.notes);
        }
    }, [auth?.todayAttendance?.notes]);

    const displayedPhotoUrl = photoUrl || auth?.todayAttendance?.site_visit_photo_url || null;

    useEffect(() => {
        return () => {
            if (photoUrl) URL.revokeObjectURL(photoUrl);
        };
    }, [photoUrl]);

    const elapsed = elapsedMs;
    const elapsedMinutes = Math.floor(elapsed / 60000);
    const shortageMinutes = Math.max(0, targetWorkMinutes - elapsedMinutes);
    const progress = Math.min(100, (elapsed / TARGET_MS) * 100);
    const overtime = Math.max(0, elapsed - TARGET_MS);
    const effectiveStart = effectiveCheckedInAt ?? checkedInAt;
    const targetEnd = effectiveStart ? new Date(effectiveStart.getTime() + TARGET_MS) : null;
    const siteReady =
        mode === 'wfh'
            ? canUseWfh
            : mode === 'office'
              ? gps.status === 'ready' && gps.isWithinRadius
              : !!siteProject && (!!photoFile || !!auth?.todayAttendance?.site_visit_photo_url);

    const isOfficeOutOfRadius =
        isWorking && mode === 'office' && gps.status === 'ready' && !gps.isWithinRadius;
    const isOfficeGpsMissing = isWorking && mode === 'office' && gps.status !== 'ready';
    const normalClosingTime = checkedInAt
        ? (() => {
              const d = new Date(
                  checkedInAt.getFullYear(),
                  checkedInAt.getMonth(),
                  checkedInAt.getDate(),
                  8,
                  0,
                  0,
                  0,
              );
              d.setMinutes(d.getMinutes() + targetWorkMinutes);
              return d;
          })()
        : null;
    const canAccumulateCheckoutNow =
        isWorking &&
        isApprovedAccumulateLate &&
        !auth?.todayAttendance?.is_weekend &&
        elapsed < TARGET_MS &&
        !!normalClosingTime &&
        Date.now() >= normalClosingTime.getTime();
    const isBeforeTargetCheckout =
        isWorking &&
        !auth?.todayAttendance?.is_weekend &&
        elapsed < TARGET_MS &&
        !canAccumulateCheckoutNow;

    const handleCheckOutClick = () => {
        if (isOfficeOutOfRadius || todayUnfinishedDailyTasks.length > 0) {
            router.visit(route('attendance.index'));
            return;
        }
        if (elapsed < TARGET_MS && !auth?.todayAttendance?.is_weekend) {
            setEarlyCheckoutModal(true);
            return;
        }
        checkOut({
            latitude: gps.latitude,
            longitude: gps.longitude,
            distance_meters: gps.distanceMeters,
        });
    };

    return (
        <section
            id="attendance-card"
            aria-labelledby="attendance-title"
            className="flex h-full flex-col overflow-hidden rounded-[22px] border-2 border-[#46797B]/45 bg-gradient-to-b from-[#F4FAFA] via-white to-white shadow-[0_14px_34px_-12px_rgba(20,30,34,0.22)]"
        >
            {/* Highlighted Hero Header with Custom Architectural Attendance Illustration */}
            <div className="relative flex flex-col gap-3.5 overflow-hidden bg-gradient-to-br from-[#131C20] via-[#192F36] to-[#28545C] px-5 py-4 text-white">
                {/* Decorative Architectural GPS Radar & Check-in Vector Graphic */}
                <svg
                    aria-hidden="true"
                    viewBox="0 0 180 120"
                    fill="none"
                    className="pointer-events-none absolute -top-3 -right-3 h-28 w-44 opacity-30"
                >
                    <circle cx="132" cy="48" r="56" stroke="#8EC2C4" strokeWidth="1" strokeDasharray="3 4" />
                    <circle cx="132" cy="48" r="38" stroke="#8EC2C4" strokeWidth="1" opacity="0.7" />
                    <circle cx="132" cy="48" r="20" fill="#46797B" fillOpacity="0.35" stroke="#B7DFE0" strokeWidth="1.2" />
                    <path
                        d="M126 48.5L130.2 52.5L138.5 43.5"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <circle cx="88" cy="24" r="3" fill="#8EC2C4" />
                    <circle cx="164" cy="78" r="2.5" fill="#8EC2C4" opacity="0.8" />
                </svg>

                <div className="relative z-10 flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-[#B7DFE0] shadow-inner ring-1 ring-white/25 backdrop-blur-sm">
                            <Fingerprint strokeWidth={1.65} className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                            <p className="text-[10px] font-semibold tracking-[0.14em] text-[#9CC7C9] uppercase">
                                Absensi Harian
                            </p>
                            <h2 id="attendance-title" className="text-[15px] font-semibold text-white">
                                Presensi Hari Ini
                            </h2>
                            <p className="truncate text-[11px] text-slate-300/80">
                                {isFieldWorker
                                    ? `Target ${targetWorkHours} jam · Sen–Jum · Sab 14:00`
                                    : `Target ${targetWorkHours} jam · Sen–Jum (08:00–17:00)`}
                            </p>
                        </div>
                    </div>
                    {!isWorking && !checkedOutAt && !isLockedDay && (
                        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold text-[#D6EFF0] ring-1 ring-white/20">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300" />
                            Belum Absen
                        </span>
                    )}
                </div>
                <div className="relative z-10">
                    <ModeToggle mode={mode} onChange={setMode} disabled={isWorking || isLockedDay} canUseWfh={canUseWfh} />
                </div>
            </div>

            <div className="flex flex-1 flex-col gap-4 p-5">
                {unclosedPast && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                        <span className="truncate">
                            Belum check-out <strong>{unclosedPast.date_formatted}</strong>
                        </span>
                        <button
                            type="button"
                            onClick={() => router.visit(route('attendance.index', { confirm_checkout: 1 }))}
                            className="shrink-0 font-semibold text-amber-800 underline hover:text-amber-950"
                        >
                            Konfirmasi
                        </button>
                    </div>
                )}

                {todayLatePermit && (
                    <div
                        className={cn(
                            'flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs',
                            todayLatePermit.status === 'approved'
                                ? isApprovedExcusedLate
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                                    : 'border-primary/30 bg-accent/60 text-foreground'
                                : 'border-amber-300 bg-amber-50 text-amber-950',
                        )}
                    >
                        <span className="flex items-center gap-1.5 truncate">
                            <Clock className="size-3.5 shrink-0" />
                            {todayLatePermit.status === 'pending' ? (
                                <>
                                    Izin Terlambat{' '}
                                    {todayLatePermit.estimated_arrival_time && (
                                        <strong>(Est. {todayLatePermit.estimated_arrival_time})</strong>
                                    )}{' '}
                                    · Menunggu ACC
                                </>
                            ) : isApprovedExcusedLate ? (
                                <>
                                    <strong>Izin Terlambat ACC</strong> · Pulang Normal (dari 08:00)
                                </>
                            ) : (
                                <>
                                    <strong>Izin Terlambat ACC</strong> · Ganti / Akumulasi Bulanan
                                </>
                            )}
                        </span>
                    </div>
                )}

                {mode === 'wfh' ? (
                    <div className="flex items-start gap-3 rounded-lg border border-sky-300/70 bg-sky-50/70 p-3 shadow-2xs">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-sky-100 text-sky-700">
                            <Laptop className="size-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-sky-950">
                                Izin WFH Disetujui Super Admin
                            </p>
                            <p className="mt-0.5 truncate text-xs text-sky-900/80">
                                {approvedWfhToday?.reason ?? auth?.todayAttendance?.notes ?? 'Kerja remote dari rumah'}
                            </p>
                            <p className="mt-1 text-[11px] text-sky-800/80">
                                Bebas radius GPS kantor · Target kerja {targetWorkHours} jam tetap berlaku
                            </p>
                        </div>
                    </div>
                ) : mode === 'office' ? (
                    <div
                        className={cn(
                            'flex items-start gap-3 rounded-lg border bg-card/95 p-3 shadow-2xs',
                            gps.status === 'ready' && !gps.isWithinRadius
                                ? 'border-destructive/40'
                                : 'border-success/35',
                        )}
                    >
                        <span
                            className={cn(
                                'flex size-9 shrink-0 items-center justify-center rounded-md',
                                gps.status === 'ready' && !gps.isWithinRadius
                                    ? 'bg-destructive/15 text-destructive'
                                    : 'bg-success/15 text-success',
                            )}
                        >
                            <Navigation className="size-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-medium">
                                    {gps.status === 'loading'
                                        ? 'Mendeteksi GPS...'
                                        : gps.status === 'error'
                                            ? 'GPS Tidak Aktif'
                                            : gps.isWithinRadius
                                                ? 'Dalam Radius Kantor'
                                                : 'Di Luar Radius Kantor'}
                                </p>
                                <div className="flex items-center gap-1.5">
                                    <span
                                        className={cn(
                                            'font-mono text-xs font-semibold',
                                            gps.status === 'ready' && !gps.isWithinRadius
                                                ? 'text-destructive'
                                                : 'text-success',
                                        )}
                                    >
                                        {gps.distanceMeters !== null ? `${gps.distanceMeters}m` : '—'}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={gps.refresh}
                                        title="Refresh GPS"
                                        className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                    >
                                        <RefreshCw
                                            className={cn('size-3', gps.status === 'loading' && 'animate-spin')}
                                        />
                                    </button>
                                </div>
                            </div>
                            <p className="truncate text-xs text-muted-foreground">
                                {gps.status === 'error' ? gps.errorMessage : officeName}
                            </p>
                            <div
                                className={cn(
                                    'mt-2 h-1 overflow-hidden rounded-full',
                                    gps.status === 'ready' && !gps.isWithinRadius
                                        ? 'bg-destructive/15'
                                        : 'bg-success/15',
                                )}
                                aria-hidden="true"
                            >
                                <div
                                    className={cn(
                                        'h-full rounded-full transition-all',
                                        gps.status === 'ready' && !gps.isWithinRadius
                                            ? 'bg-destructive'
                                            : 'bg-success',
                                    )}
                                    style={{
                                        width: `${gps.distanceMeters !== null
                                            ? Math.min(
                                                100,
                                                Math.round((gps.distanceMeters / Math.max(1, radiusMeters)) * 100),
                                            )
                                            : 45
                                            }%`,
                                    }}
                                />
                            </div>
                            <p className="mt-1 text-[11px] text-muted-foreground">
                                Radius maksimum {radiusMeters}m
                                {gps.accuracy !== null ? ` · Akurasi GPS ±${gps.accuracy}m` : ''}
                            </p>
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col gap-3 rounded-lg border border-primary/20 bg-card/95 p-3 shadow-2xs">
                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-medium text-muted-foreground" id="site-project-label">
                                Proyek Site Visit
                            </label>
                            <Select
                                items={projectItems}
                                value={siteProject}
                                onValueChange={(v) => setSiteProject(v as string | null)}
                                disabled={isWorking}
                            >
                                <SelectTrigger className="h-9 w-full bg-background" aria-labelledby="site-project-label">
                                    <SelectValue placeholder="Pilih proyek lapangan" />
                                </SelectTrigger>
                                <SelectContent>
                                    {fieldProjectItems.length > 0 && (
                                        <div className="px-2 pt-1.5 pb-1 text-[10px] font-semibold tracking-wider text-primary uppercase">
                                            Proyek Pembangunan (Lapangan)
                                        </div>
                                    )}
                                    {fieldProjectItems.map((p) => (
                                        <SelectItem key={p.value} value={p.value}>
                                            {p.label}
                                        </SelectItem>
                                    ))}
                                    {planningProjectItems.length > 0 && (
                                        <div className="mt-1 border-t px-2 pt-2 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                            Proyek Perencanaan (Survey)
                                        </div>
                                    )}
                                    {planningProjectItems.map((p) => (
                                        <SelectItem key={p.value} value={p.value}>
                                            {p.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {projectItems.length === 0 && (
                                <p className="text-[11px] text-amber-700">
                                    {isFieldWorker
                                        ? 'Belum ada proyek Pembangunan yang sedang berjalan. Hubungi admin.'
                                        : 'Belum ada proyek aktif.'}
                                </p>
                            )}
                        </div>

                        {displayedPhotoUrl ? (
                            <div className="relative overflow-hidden rounded-lg border">
                                <img src={displayedPhotoUrl} alt="Foto bukti lokasi site visit" className="h-28 w-full object-cover" />
                                {!isWorking && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPhotoUrl(null);
                                            setPhotoFile(null);
                                        }}
                                        className="absolute top-2 right-2 rounded-md bg-background/90 p-1 text-foreground shadow-sm outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-ring/50"
                                    >
                                        <X className="size-3.5" aria-hidden="true" />
                                        <span className="sr-only">Hapus foto</span>
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/40 px-4 py-4 text-center">
                                <div className="flex flex-wrap items-center justify-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setCameraOpen(true)}
                                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                                    >
                                        <Camera className="size-3.5" aria-hidden="true" />
                                        Kamera Laptop / HP
                                    </button>
                                    <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border bg-background px-3 text-xs font-medium hover:bg-muted">
                                        Lampirkan Foto
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="sr-only"
                                            onChange={(e) => {
                                                const file = e.target.files?.[0];
                                                if (file) {
                                                    setPhotoFile(file);
                                                    setPhotoUrl(URL.createObjectURL(file));
                                                }
                                            }}
                                        />
                                    </label>
                                </div>
                                <span className="text-[11px] text-muted-foreground">
                                    Wajib foto bukti lokasi proyek (kamera / lampiran)
                                </span>
                            </div>
                        )}
                        <input
                            type="text"
                            disabled={isWorking}
                            value={siteNotes}
                            onChange={(e) => setSiteNotes(e.target.value)}
                            placeholder="Keterangan kegiatan (opsional)"
                            className="h-9 w-full rounded-lg border bg-background px-3 text-xs outline-none focus-visible:border-ring"
                        />
                        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <MapPin className="size-3" aria-hidden="true" />
                            Lokasi GPS akan direkam otomatis saat check-in
                        </p>
                    </div>
                )}

                <div className="rounded-lg border border-primary/25 bg-card p-4 shadow-2xs">
                    <div className="flex items-end justify-between gap-3">
                        <div>
                            <p className="text-xs font-medium text-muted-foreground">Durasi kerja</p>
                            <p className="font-mono text-2xl font-semibold tracking-tight text-primary tabular-nums">
                                {formatDuration(elapsed)}
                            </p>
                        </div>
                        <StatusPill isWorking={isWorking} hasCheckedOut={!!checkedOutAt} overtime={overtime} />
                    </div>
                    <div
                        className="mt-3 h-2 overflow-hidden rounded-full bg-accent"
                        role="progressbar"
                        aria-label={`Progres target ${targetWorkHours} jam kerja`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(progress)}
                    >
                        <div
                            className={cn(
                                'h-full rounded-full transition-[width] duration-700',
                                overtime > 0 ? 'bg-warning' : 'bg-primary',
                            )}
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 border-t pt-3 text-xs">
                        <TimeStat icon={LogIn} label="Masuk" value={checkedInAt ? formatClock(checkedInAt).slice(0, 5) : '—'} />
                        <TimeStat icon={Clock} label="Target pulang" value={targetEnd ? formatClock(targetEnd).slice(0, 5) : '—'} />
                        <TimeStat
                            icon={Timer}
                            label="Lembur"
                            value={overtime > 0 ? `+${formatDuration(overtime, false)}` : '0j 00m'}
                            highlight={overtime > 0}
                        />
                    </div>
                </div>

                {/* Action Button */}
                <div className="mt-auto">
                    {isLockedDay ? (
                        <div className="flex min-h-10 w-full items-center justify-center rounded-lg border border-dashed bg-muted/40 px-3 py-2 text-center text-xs font-medium text-muted-foreground">
                            {isHolidayLocked && todayHoliday
                                ? `${todayHoliday.source_label}: ${todayHoliday.name} (Absensi Terkunci)`
                                : 'Hari Ini Terkunci (Izin / Cuti / Sakit / Ganti Hari)'}
                        </div>
                    ) : isWorking ? (
                        <div className="flex flex-col gap-1.5">
                            {isBeforeTargetCheckout ? (
                                <div className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-primary/25 bg-accent/55 px-3 text-xs font-medium text-primary">
                                    <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                                    <span>
                                        Sedang Bekerja · Check-out dibuka{' '}
                                        <strong className="font-mono">
                                            {targetEnd ? formatClock(targetEnd).slice(0, 5) : '--:--'} WIB
                                        </strong>
                                    </span>
                                </div>
                            ) : isOfficeOutOfRadius ? (
                                <button
                                    type="button"
                                    onClick={() => router.visit(route('attendance.index'))}
                                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100"
                                >
                                    <Camera className="size-4 text-amber-700" aria-hidden="true" />
                                    Di Luar Kantor · Pulang dari Site Visit →
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    disabled={isOfficeGpsMissing}
                                    onClick={handleCheckOutClick}
                                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-primary/35 bg-card text-sm font-medium text-foreground transition-colors outline-none hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <LogOut className="size-4 text-primary" aria-hidden="true" />
                                    {isOfficeGpsMissing
                                        ? 'Aktifkan Izin GPS untuk Check-out'
                                        : canAccumulateCheckoutNow
                                        ? 'Check-out (Masuk Akumulasi)'
                                        : 'Check-out'}
                                </button>
                            )}
                            <div className="flex items-center justify-between px-0.5 text-[11px] text-muted-foreground">
                                <button
                                    type="button"
                                    onClick={() => router.visit(route('attendance.index'))}
                                    className="hover:text-foreground hover:underline"
                                >
                                    Koreksi jam masuk?
                                </button>
                                {isBeforeTargetCheckout ? (
                                    <button
                                        type="button"
                                        disabled={isOfficeGpsMissing}
                                        onClick={handleCheckOutClick}
                                        className="hover:text-amber-700 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {isOfficeGpsMissing ? 'Aktifkan GPS untuk Pulang Cepat' : 'Izin Pulang Cepat'}
                                    </button>
                                ) : (
                                    elapsedMinutes >= targetWorkMinutes &&
                                    (mode !== 'office' || (gps.status === 'ready' && gps.isWithinRadius)) && (
                                        <button
                                            type="button"
                                            onClick={() => router.visit(route('attendance.index'))}
                                            className="font-medium text-primary hover:underline"
                                        >
                                            Check-out &amp; Langsung Lembur →
                                        </button>
                                    )
                                )}
                            </div>
                        </div>
                    ) : checkedOutAt ? (
                        <div className="flex flex-col gap-2">
                            {activeOvertime ? (
                                <button
                                    type="button"
                                    onClick={() => router.visit(route('attendance.index'))}
                                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-amber-600 text-sm font-medium text-white transition-colors hover:bg-amber-700"
                                >
                                    <Timer className="size-4 animate-pulse" aria-hidden="true" />
                                    Lembur Sedang Berjalan →
                                </button>
                            ) : hasCompletedOvertimeToday ? (
                                <div className="flex h-10 w-full items-center justify-center rounded-lg border border-success/30 bg-success/10 px-3 text-xs font-semibold text-success">
                                    Lembur Hari Ini Selesai (1x/hari · {todayOvertime?.status})
                                </div>
                            ) : (
                                <>
                                    <button
                                        type="button"
                                        disabled={cooldownRemainingSeconds > 0}
                                        onClick={() => router.visit(route('attendance.index'))}
                                        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-primary-foreground transition-colors outline-none hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        <Timer className="size-4" aria-hidden="true" />
                                        {cooldownRemainingSeconds > 0
                                            ? `Mulai Lembur (${formatCooldown(cooldownRemainingSeconds)})`
                                            : 'Mulai Lembur Sekarang'}
                                    </button>
                                    <div className="flex items-center justify-between px-0.5 text-[11px] text-muted-foreground">
                                        {cooldownRemainingSeconds > 0 ? (
                                            <span>Jeda wajib sebelum lembur</span>
                                        ) : (
                                            <span className="font-medium text-success">Siap mulai lembur</span>
                                        )}
                                        <span className="text-muted-foreground/80">Presensi hari ini selesai</span>
                                    </div>
                                </>
                            )}
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() =>
                                checkIn({
                                    latitude: gps.latitude,
                                    longitude: gps.longitude,
                                    distance_meters: gps.distanceMeters,
                                    site_visit_project_id: mode === 'site' ? siteProject : null,
                                    site_visit_photo: mode === 'site' ? photoFile : null,
                                    notes: mode === 'site' ? siteNotes : null,
                                })
                            }
                            disabled={!siteReady}
                            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-600 to-emerald-500 text-xs font-semibold text-white shadow-md shadow-emerald-600/25 transition-all outline-none hover:from-emerald-700 hover:to-emerald-600 focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <LogIn strokeWidth={1.65} className="h-4 w-4" aria-hidden="true" />
                            {mode === 'wfh'
                                ? 'Check-in WFH'
                                : mode === 'office'
                                  ? gps.status === 'loading'
                                      ? 'Mendeteksi GPS…'
                                      : gps.status !== 'ready'
                                      ? 'Aktifkan Izin Lokasi (GPS)'
                                      : !gps.isWithinRadius
                                      ? `Di Luar Radius (${gps.distanceMeters}m)`
                                      : 'Check-in Kantor'
                                  : 'Check-in Site Visit'}
                        </button>
                    )}
                </div>
            </div>

            {earlyCheckoutModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div
                        className="fixed inset-0 bg-black/30 backdrop-blur-xs"
                        onClick={() => setEarlyCheckoutModal(false)}
                    />
                    <div className="relative z-10 w-full max-w-md rounded-xl border bg-card p-6 shadow-xl">
                        <div className="flex items-start gap-3">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-warning/20 text-amber-800">
                                <AlertTriangle className="size-5" />
                            </span>
                            <div>
                                <h3 className="text-base font-semibold">
                                    {isApprovedAccumulateLate
                                        ? 'Check-out dengan Izin Terlambat (Akumulasi)'
                                        : `Durasi Kerja Belum Mencapai ${targetWorkHours} Jam`}
                                </h3>
                                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                                    Anda baru bekerja selama{' '}
                                    <strong className="text-foreground">
                                        {formatDuration(elapsed, false)}
                                    </strong>{' '}
                                    dari target {targetWorkHours} jam ({targetWorkMinutes} menit).{' '}
                                    {isApprovedAccumulateLate ? (
                                        <>
                                            Sisa{' '}
                                            <strong className="text-amber-700">
                                                {shortageMinutes} menit
                                            </strong>{' '}
                                            akan masuk ke <strong>Saldo Akumulasi Jam bulan ini</strong> (reset otomatis tiap awal bulan).
                                        </>
                                    ) : (
                                        <>
                                            Checkout sekarang akan mencatat kekurangan{' '}
                                            <strong className="text-amber-700">
                                                {shortageMinutes} menit
                                            </strong>{' '}
                                            dengan status <code className="font-mono">kurang_jam</code>.
                                        </>
                                    )}
                                </p>
                            </div>
                        </div>
                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setEarlyCheckoutModal(false)}
                                className="h-9 rounded-lg border bg-card px-3.5 text-xs font-medium hover:bg-muted"
                            >
                                Batal (Lanjut Kerja)
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setEarlyCheckoutModal(false);
                                    checkOut({
                                        latitude: gps.latitude,
                                        longitude: gps.longitude,
                                        distance_meters: gps.distanceMeters,
                                    });
                                }}
                                className="h-9 rounded-lg bg-amber-600 px-3.5 text-xs font-medium text-white hover:bg-amber-700"
                            >
                                {isApprovedAccumulateLate
                                    ? 'Check-out & Masuk Akumulasi'
                                    : 'Tetap Check-out (Catat Kurang Jam)'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <CameraCaptureModal
                open={cameraOpen}
                onClose={() => setCameraOpen(false)}
                onCapture={(file, preview) => {
                    setPhotoFile(file);
                    setPhotoUrl(preview);
                }}
            />
        </section>
    );
}

function ModeToggle({
    mode,
    onChange,
    disabled,
    canUseWfh = false,
}: {
    mode: AttendanceMode;
    onChange: (m: AttendanceMode) => void;
    disabled: boolean;
    canUseWfh?: boolean;
}) {
    const options = [
        ...(canUseWfh || mode === 'wfh'
            ? [{ value: 'wfh' as const, label: 'WFH', icon: Laptop }]
            : []),
        { value: 'office' as const, label: 'Kantor', icon: Building2 },
        { value: 'site' as const, label: 'Site Visit', icon: HardHat },
    ];
    return (
        <div role="radiogroup" aria-label="Mode presensi" className="flex w-full rounded-full border border-white/15 bg-white/10 p-0.5">
            {options.map((opt) => {
                const Icon = opt.icon;
                const selected = mode === opt.value;
                return (
                    <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={disabled && !selected}
                        onClick={() => onChange(opt.value)}
                        className={cn(
                            'inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-white/30 disabled:opacity-40',
                            selected ? 'bg-white text-[#141E22] shadow-sm' : 'text-slate-200/80 hover:text-white',
                        )}
                    >
                        <Icon strokeWidth={1.65} className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {opt.label}
                    </button>
                );
            })}
        </div>
    );
}

function StatusPill({ isWorking, hasCheckedOut, overtime }: { isWorking: boolean; hasCheckedOut: boolean; overtime: number }) {
    if (overtime > 0)
        return <span className="rounded-full bg-warning/20 px-2 py-0.5 text-[11px] font-medium text-amber-800">Lembur aktif</span>;
    if (isWorking)
        return <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">Sedang bekerja</span>;
    if (hasCheckedOut)
        return <span className="rounded-full bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground border">Selesai</span>;
    return <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-accent-foreground">Belum check-in</span>;
}

function TimeStat({
    icon: Icon,
    label,
    value,
    highlight,
}: {
    icon: typeof Clock;
    label: string;
    value: string;
    highlight?: boolean;
}) {
    return (
        <div className="flex flex-col gap-0.5">
            <span className="flex items-center gap-1 text-muted-foreground">
                <Icon className="size-3" aria-hidden="true" />
                {label}
            </span>
            <span className={cn('font-mono font-medium tabular-nums', highlight && 'text-amber-700')}>{value}</span>
        </div>
    );
}
