import * as React from 'react';
import { useMemo, useState } from 'react';
import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpRight,
    CalendarDays,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    List,
} from 'lucide-react';
import { getIndonesianHoliday, type IndonesianHoliday } from '@/lib/indonesian-holidays';
import { cn } from '@/lib/utils';

export interface TimelineStage {
    id: number;
    name: string;
    status: 'pending' | 'active' | 'completed';
    update_design_date?: string | null;
    client_response_date?: string | null;
}

export interface TimelineProject {
    id: number;
    name: string;
    client_name: string;
    pic?: string;
    active_stage?: string;
    status: string;
    start_date?: string | null;
    due_date?: string | null;
    next_deadline?: string | null;
    stages: TimelineStage[];
}

type CellKind =
    | 'deadline'
    | 'deadline_internal'
    | 'working'
    | 'owner_ball'
    | 'review';

interface CellState {
    kind: CellKind;
    stageName: string;
    note: string;
}

const addDaysIso = (iso: string, days: number): string => {
    const d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().split('T')[0];
};

const diffDaysIso = (fromIso: string, toIso: string): number => {
    const a = new Date(fromIso + 'T00:00:00Z').getTime();
    const b = new Date(toIso + 'T00:00:00Z').getTime();
    return Math.round((b - a) / (1000 * 60 * 60 * 24));
};

const eachDate = (startIso: string, endIso: string, cb: (iso: string) => void) => {
    if (!startIso || !endIso || startIso > endIso) return;
    let curr = startIso;
    let guard = 0;
    while (curr <= endIso && guard < 370) {
        cb(curr);
        curr = addDaysIso(curr, 1);
        guard++;
    }
};

const toLocalIso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const shortenStage = (name?: string): string => {
    if (!name) return 'Plan';
    const map: Record<string, string> = {
        'Tahap Konseptual V1': 'K V1',
        'Tahap Konseptual V2': 'K V2',
        'Tahap Pengembangan V1': 'P V1',
        'Tahap Pengembangan V2': 'P V2',
    };
    if (map[name]) return map[name];
    if (name.length <= 8) return name;
    return name.slice(0, 8);
};

const stageBadgeClass = (name?: string, status?: string): string => {
    if (status === 'final_review') return 'bg-violet-100 text-violet-800 border-violet-200';
    if (status === 'done') return 'bg-blue-100 text-blue-800 border-blue-200';
    if (status === 'review') return 'bg-purple-100 text-purple-800 border-purple-200';
    if (!name) return 'bg-slate-100 text-slate-700 border-slate-200';
    const lower = name.toLowerCase();
    if (lower.includes('konseptual')) return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (lower.includes('pengembangan')) return 'bg-sky-50 text-sky-800 border-sky-200';
    if (lower.includes('ded')) return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    if (lower.includes('rab')) return 'bg-amber-50 text-amber-800 border-amber-200';
    return 'bg-teal-50 text-teal-800 border-teal-200';
};

export function ProjectsTimelineCalendar({ projects }: { projects: TimelineProject[] }) {
    const todayIso = toLocalIso(new Date());
    const [startDateIso, setStartDateIso] = useState<string>(() => addDaysIso(todayIso, -2));
    const [viewMode, setViewMode] = useState<'timeline' | 'agenda'>('timeline');
    const [picFilter, setPicFilter] = useState<string>('all');
    const [projectFilter, setProjectFilter] = useState<string>('all');
    const [stageFilter, setStageFilter] = useState<string>('all');
    const [showClosed, setShowClosed] = useState<boolean>(false);
    const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
    const [selectedCell, setSelectedCell] = useState<{
        project: TimelineProject;
        iso: string;
        stageName: string;
        note: string;
    } | null>(null);

    const DAYS_COUNT = 24;

    const dateColumns = useMemo(() => {
        const dayNames = ['Mg', 'Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb'];
        const cols: Array<{
            iso: string;
            dayNum: number;
            dayName: string;
            monthShort: string;
            monthYearLabel: string;
            isToday: boolean;
            isPast: boolean;
            isWeekend: boolean;
            holiday: IndonesianHoliday | null;
        }> = [];
        for (let i = 0; i < DAYS_COUNT; i++) {
            const iso = addDaysIso(startDateIso, i);
            const d = new Date(iso + 'T00:00:00Z');
            const dow = d.getUTCDay();
            cols.push({
                iso,
                dayNum: d.getUTCDate(),
                dayName: dayNames[dow],
                monthShort: d.toLocaleDateString('id-ID', { month: 'short', timeZone: 'UTC' }),
                monthYearLabel: d.toLocaleDateString('id-ID', {
                    month: 'long',
                    year: 'numeric',
                    timeZone: 'UTC',
                }),
                isToday: iso === todayIso,
                isPast: iso < todayIso,
                isWeekend: dow === 0 || dow === 6,
                holiday: getIndonesianHoliday(iso),
            });
        }
        return cols;
    }, [startDateIso, todayIso]);

    const visibleHolidays = useMemo(
        () => dateColumns.filter((c) => c.holiday !== null).map((c) => c.holiday!),
        [dateColumns],
    );

    const monthGroups = useMemo(() => {
        const groups: Array<{ label: string; count: number }> = [];
        dateColumns.forEach((col) => {
            const last = groups[groups.length - 1];
            if (last && last.label === col.monthYearLabel) {
                last.count += 1;
            } else {
                groups.push({ label: col.monthYearLabel, count: 1 });
            }
        });
        return groups;
    }, [dateColumns]);

    const picOptions = useMemo(() => {
        const set = new Set<string>();
        projects.forEach((p) => {
            if (p.pic && p.pic !== '-') set.add(p.pic);
        });
        return Array.from(set).sort();
    }, [projects]);

    const closedCount = useMemo(
        () => projects.filter((p) => p.status === 'final_review' || p.status === 'done').length,
        [projects],
    );

    const visiblePool = useMemo(
        () =>
            showClosed
                ? projects
                : projects.filter((p) => p.status !== 'final_review' && p.status !== 'done'),
        [projects, showClosed],
    );

    const filteredProjects = useMemo(() => {
        return visiblePool.filter((p) => {
            if (picFilter !== 'all' && p.pic !== picFilter) return false;
            if (projectFilter !== 'all' && String(p.id) !== projectFilter) return false;
            if (stageFilter !== 'all') {
                const lower = (p.active_stage ?? '').toLowerCase();
                if (stageFilter === 'review' && p.status !== 'review') return false;
                if (stageFilter !== 'review' && !lower.includes(stageFilter)) return false;
            }
            return true;
        });
    }, [visiblePool, picFilter, projectFilter, stageFilter]);

    // Build date map per project
    const projectCellMaps = useMemo(() => {
        const result: Record<number, Record<string, CellState>> = {};

        filteredProjects.forEach((project) => {
            const map: Record<string, CellState> = {};
            let cursor = project.start_date || '';

            const setCell = (iso: string, next: CellState) => {
                const priority: Record<CellKind, number> = {
                    deadline: 5,
                    deadline_internal: 4,
                    review: 3,
                    owner_ball: 2,
                    working: 1,
                };
                const existing = map[iso];
                if (!existing || priority[next.kind] >= priority[existing.kind]) {
                    map[iso] = next;
                }
            };

            project.stages.forEach((stage) => {
                const designEnd = stage.update_design_date || '';
                const clientEnd = stage.client_response_date || '';

                if (designEnd) {
                    const workStart = cursor && cursor <= designEnd ? cursor : designEnd;
                    eachDate(workStart, designEnd, (iso) => {
                        if (iso === designEnd) {
                            setCell(iso, {
                                kind: 'deadline',
                                stageName: stage.name,
                                note: `Deadline Update Desain: ${stage.name}`,
                            });
                        } else if (stage.status === 'active') {
                            setCell(iso, {
                                kind: project.status === 'review' ? 'review' : 'working',
                                stageName: stage.name,
                                note: `PIC mengerjakan: ${stage.name}`,
                            });
                        }
                    });
                }

                if (clientEnd) {
                    const reviewStart = designEnd ? addDaysIso(designEnd, 1) : clientEnd;
                    eachDate(reviewStart <= clientEnd ? reviewStart : clientEnd, clientEnd, (iso) => {
                        if (iso === clientEnd) {
                            setCell(iso, {
                                kind: 'deadline_internal',
                                stageName: stage.name,
                                note: `Batas Respon Klien: ${stage.name}`,
                            });
                        } else {
                            setCell(iso, {
                                kind: 'owner_ball',
                                stageName: stage.name,
                                note: `Menunggu Respon Klien: ${stage.name}`,
                            });
                        }
                    });
                }

                if (clientEnd) cursor = addDaysIso(clientEnd, 1);
                else if (designEnd) cursor = addDaysIso(designEnd, 1);
            });

            if (project.due_date) {
                setCell(project.due_date, {
                    kind: 'deadline',
                    stageName: 'Serah Terima',
                    note: 'Deadline Serah Terima Proyek',
                });
            }

            result[project.id] = map;
        });

        return result;
    }, [filteredProjects]);

    // Count holiday collisions on deadlines across visible range
    const holidayCollisionCount = useMemo(() => {
        let count = 0;
        filteredProjects.forEach((p) => {
            const map = projectCellMaps[p.id] || {};
            dateColumns.forEach((col) => {
                if (!col.holiday) return;
                const cell = map[col.iso];
                if (cell && (cell.kind === 'deadline' || cell.kind === 'deadline_internal')) {
                    count++;
                }
            });
        });
        return count;
    }, [filteredProjects, projectCellMaps, dateColumns]);

    // Build Agenda List (for Ringkas mode) — upcoming & overdue milestones sorted nearest-first
    const agendaRows = useMemo(() => {
        const items: Array<{
            project: TimelineProject;
            iso: string;
            kind: 'deadline' | 'deadline_internal';
            stageName: string;
            label: string;
            daysDiff: number;
            holiday: IndonesianHoliday | null;
        }> = [];

        filteredProjects.forEach((project) => {
            const candidates: Array<{
                iso: string;
                kind: 'deadline' | 'deadline_internal';
                stageName: string;
                label: string;
            }> = [];

            project.stages.forEach((st) => {
                if (st.status === 'completed') return;
                if (st.update_design_date) {
                    candidates.push({
                        iso: st.update_design_date,
                        kind: 'deadline',
                        stageName: st.name,
                        label: `Deadline Desain (${st.name})`,
                    });
                }
                if (st.client_response_date) {
                    candidates.push({
                        iso: st.client_response_date,
                        kind: 'deadline_internal',
                        stageName: st.name,
                        label: `Batas Respon Klien (${st.name})`,
                    });
                }
            });

            if (candidates.length === 0 && project.due_date) {
                candidates.push({
                    iso: project.due_date,
                    kind: 'deadline',
                    stageName: 'Serah Terima',
                    label: 'Deadline Serah Terima Proyek',
                });
            }

            candidates.sort((a, b) => a.iso.localeCompare(b.iso));
            const nextOne = candidates.find((c) => c.iso >= todayIso) ?? candidates[0];

            if (nextOne) {
                items.push({
                    project,
                    ...nextOne,
                    daysDiff: diffDaysIso(todayIso, nextOne.iso),
                    holiday: getIndonesianHoliday(nextOne.iso),
                });
            }
        });

        return items.sort((a, b) => a.iso.localeCompare(b.iso));
    }, [filteredProjects, todayIso]);

    const lastVisibleIso = dateColumns[dateColumns.length - 1]?.iso ?? '';
    const formatShortDate = (iso: string) =>
        new Date(iso + 'T00:00:00Z').toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: iso.slice(0, 4) !== todayIso.slice(0, 4) ? 'numeric' : undefined,
            timeZone: 'UTC',
        });

    const formatFullShortDate = (iso: string) =>
        new Date(iso + 'T00:00:00Z').toLocaleDateString('id-ID', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            timeZone: 'UTC',
        });

    const rangeLabel = `${dateColumns[0]?.dayNum} ${dateColumns[0]?.monthShort} – ${
        dateColumns[dateColumns.length - 1]?.dayNum
    } ${dateColumns[dateColumns.length - 1]?.monthShort}`;

    return (
        <section
            aria-label="Timeline proyek perencanaan"
            className="flex flex-col gap-3 rounded-[22px] border border-slate-200/70 bg-white p-4 shadow-sm sm:p-5"
        >
            {/* Header Bar */}
            <div className="flex flex-col gap-2.5">
                {/* Row 1: Title, View Toggle & Date Navigation */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                        type="button"
                        onClick={() => setIsCollapsed((prev) => !prev)}
                        className="flex items-center gap-3 text-left transition-opacity hover:opacity-85"
                    >
                        <span className="flex size-9 items-center justify-center rounded-full bg-[#EAF2F3] text-[#46797B]">
                            <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-[14.5px] font-semibold tracking-tight text-[#151A1C]">
                                    Timeline Proyek Perencanaan
                                </h2>
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#F6F8F9] px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                                    {isCollapsed ? (
                                        <>
                                            Buka <ChevronDown className="size-3" />
                                        </>
                                    ) : (
                                        <>
                                            Tutup <ChevronUp className="size-3" />
                                        </>
                                    )}
                                </span>
                                {!isCollapsed && holidayCollisionCount > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-rose-200/80">
                                        <AlertTriangle className="size-3" />
                                        {holidayCollisionCount} jadwal kena libur
                                    </span>
                                )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                                {viewMode === 'timeline' ? `Rentang ${rangeLabel} · ` : ''}
                                {filteredProjects.length}{' '}
                                {showClosed ? 'proyek ditampilkan' : 'proyek aktif'} · urut deadline terdekat
                            </p>
                        </div>
                    </button>

                    {!isCollapsed && (
                        <div className="flex flex-wrap items-center gap-2">
                            {/* View Switcher: Timeline vs Ringkas */}
                            <div className="inline-flex items-center rounded-full border border-slate-200/80 bg-[#F6F8F9] p-0.5 text-[11px]">
                                <button
                                    type="button"
                                    onClick={() => setViewMode('timeline')}
                                    className={cn(
                                        'inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold transition-colors',
                                        viewMode === 'timeline'
                                            ? 'bg-[#162328] text-white shadow-sm'
                                            : 'text-slate-500 hover:text-[#151A1C]',
                                    )}
                                >
                                    <CalendarDays className="size-3" />
                                    Timeline
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewMode('agenda')}
                                    className={cn(
                                        'inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold transition-colors',
                                        viewMode === 'agenda'
                                            ? 'bg-[#162328] text-white shadow-sm'
                                            : 'text-slate-500 hover:text-[#151A1C]',
                                    )}
                                >
                                    <List className="size-3" />
                                    Ringkas ({agendaRows.length})
                                </button>
                            </div>

                            {viewMode === 'timeline' && (
                                <div className="inline-flex shrink-0 items-center rounded-lg border bg-background">
                                    <button
                                        type="button"
                                        onClick={() => setStartDateIso((d) => addDaysIso(d, -7))}
                                        className="rounded-l-lg p-1.5 hover:bg-muted"
                                        title="Mundur 1 minggu"
                                    >
                                        <ChevronLeft className="size-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setStartDateIso(addDaysIso(todayIso, -2))}
                                        className="border-x px-3 py-1 text-[11px] font-semibold hover:bg-muted"
                                    >
                                        Hari Ini
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setStartDateIso((d) => addDaysIso(d, 7))}
                                        className="rounded-r-lg p-1.5 hover:bg-muted"
                                        title="Maju 1 minggu"
                                    >
                                        <ChevronRight className="size-3.5" />
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Row 2: Filter Toolbar */}
                {!isCollapsed && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                            {visiblePool.length > 1 && (
                                <select
                                    value={projectFilter}
                                    onChange={(e) => setProjectFilter(e.target.value)}
                                    className="h-8 max-w-[200px] truncate rounded-lg border bg-background px-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
                                    aria-label="Pilih Proyek"
                                >
                                    <option value="all">Semua Proyek ({visiblePool.length})</option>
                                    {visiblePool.map((p) => (
                                        <option key={p.id} value={String(p.id)}>
                                            {p.name}
                                        </option>
                                    ))}
                                </select>
                            )}

                            <select
                                value={stageFilter}
                                onChange={(e) => setStageFilter(e.target.value)}
                                className="h-8 rounded-lg border bg-background px-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
                                aria-label="Filter Tahap"
                            >
                                <option value="all">Semua Tahap</option>
                                <option value="konseptual">Tahap Konseptual</option>
                                <option value="pengembangan">Tahap Pengembangan</option>
                                <option value="ded">Tahap DED</option>
                                <option value="rab">Tahap RAB</option>
                                <option value="review">Sedang Review</option>
                            </select>

                            {picOptions.length > 0 && (
                                <select
                                    value={picFilter}
                                    onChange={(e) => setPicFilter(e.target.value)}
                                    className="h-8 rounded-lg border bg-background px-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
                                    aria-label="Filter PIC"
                                >
                                    <option value="all">Semua PIC</option>
                                    {picOptions.map((pic) => (
                                        <option key={pic} value={pic}>
                                            PIC: {pic}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>

                        {closedCount > 0 && (
                            <button
                                type="button"
                                onClick={() => setShowClosed((prev) => !prev)}
                                className={cn(
                                    'h-8 shrink-0 rounded-lg border px-3 text-xs font-medium transition',
                                    showClosed
                                        ? 'border-violet-300 bg-violet-50 text-violet-800'
                                        : 'bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
                                )}
                                title="Tampilkan proyek berstatus Menunggu Review Akhir Klien atau Selesai"
                            >
                                {showClosed
                                    ? `Sembunyikan Review Akhir / Selesai (${closedCount})`
                                    : `+ Review Akhir / Selesai (${closedCount})`}
                            </button>
                        )}
                    </div>
                )}
            </div>

            {!isCollapsed &&
                (viewMode === 'agenda' ? (
                    /* Mode Ringkas: Daftar Deadline Terdekat (Clean & Super Scannable) */
                    <div className="divide-y rounded-xl border bg-background/40">
                        {agendaRows.length === 0 ? (
                            <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                                Belum ada jadwal deadline aktif pada proyek yang dipilih.
                            </div>
                        ) : (
                            agendaRows.map((row) => {
                                const countdownLabel =
                                    row.daysDiff < 0
                                        ? `Lewat ${Math.abs(row.daysDiff)} hr`
                                        : row.daysDiff === 0
                                          ? 'Hari Ini!'
                                          : row.daysDiff === 1
                                            ? 'Besok'
                                            : `${row.daysDiff} hr lagi`;

                                const countdownCls =
                                    row.daysDiff < 0
                                        ? 'bg-rose-100 text-rose-800'
                                        : row.daysDiff <= 2
                                          ? 'bg-amber-100 text-amber-900'
                                          : 'bg-muted text-muted-foreground';

                                return (
                                    <Link
                                        key={`${row.project.id}-${row.iso}`}
                                        href={route('projects.show', row.project.id)}
                                        className="flex flex-col gap-2 px-4 py-3 transition hover:bg-muted/35 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                        <div className="flex min-w-0 items-center gap-3">
                                            <div
                                                className={cn(
                                                    'flex w-16 shrink-0 flex-col items-center justify-center rounded-lg border py-1 text-center',
                                                    row.holiday
                                                        ? 'border-rose-300 bg-rose-50 text-rose-800'
                                                        : row.kind === 'deadline'
                                                          ? 'border-rose-200 bg-rose-50/70 text-rose-700'
                                                          : 'border-amber-200 bg-amber-50/70 text-amber-800',
                                                )}
                                            >
                                                <span className="font-mono text-[11px] font-bold leading-tight">
                                                    {formatFullShortDate(row.iso)}
                                                </span>
                                                <span className="text-[9px] font-bold uppercase opacity-80">
                                                    {row.kind === 'deadline' ? 'DL Desain' : 'Respon'}
                                                </span>
                                            </div>
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="truncate text-xs font-bold text-foreground">
                                                        {row.project.name}
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            'rounded border px-1.5 py-px text-[9.5px] font-semibold',
                                                            stageBadgeClass(
                                                                row.project.active_stage,
                                                                row.project.status,
                                                            ),
                                                        )}
                                                    >
                                                        {shortenStage(row.project.active_stage)}
                                                    </span>
                                                </div>
                                                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                                    {row.label} · PIC: <strong>{row.project.pic || '-'}</strong>
                                                </p>
                                                {row.holiday && (
                                                    <p className="mt-1 inline-flex items-center gap-1 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800">
                                                        <AlertTriangle className="size-3" />
                                                        Bertepatan dengan{' '}
                                                        {row.holiday.kind === 'national'
                                                            ? 'Libur Nasional'
                                                            : 'Cuti Bersama'}
                                                        : {row.holiday.name}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                                            <span
                                                className={cn(
                                                    'rounded-full px-2.5 py-0.5 text-[10.5px] font-bold tabular-nums',
                                                    countdownCls,
                                                )}
                                            >
                                                {countdownLabel}
                                            </span>
                                            <ArrowUpRight className="size-4 text-muted-foreground" />
                                        </div>
                                    </Link>
                                );
                            })
                        )}
                    </div>
                ) : (
                    <>
                        {/* Calm, Clean Gantt Matrix Table */}
                        <div className="relative isolate z-0 max-h-[420px] overflow-auto rounded-xl border border-border">
                            <table className="w-max min-w-full border-separate border-spacing-0 text-[11px]">
                                <thead className="sticky top-0 z-20 bg-card">
                                    {/* Row 1: Sticky Left Headers + Month/Year Groups */}
                                    <tr>
                                        <th
                                            rowSpan={2}
                                            className="sticky left-0 z-30 w-9 min-w-[36px] border-b border-r border-border bg-muted/80 px-2 py-2 text-center text-[10px] font-bold text-muted-foreground align-middle"
                                        >
                                            NO
                                        </th>
                                        <th
                                            rowSpan={2}
                                            className="sticky left-9 z-30 w-[190px] min-w-[190px] max-w-[190px] border-b border-r border-border bg-muted/80 px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground shadow-[2px_0_6px_-2px_rgba(0,0,0,0.06)] align-middle"
                                        >
                                            Proyek &amp; PIC
                                        </th>
                                        <th
                                            rowSpan={2}
                                            className="w-[62px] min-w-[62px] border-b border-r border-border bg-muted/60 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap align-middle"
                                        >
                                            Tahap
                                        </th>
                                        {monthGroups.map((grp, idx) => (
                                            <th
                                                key={`${grp.label}-${idx}`}
                                                colSpan={grp.count}
                                                className="border-b border-r border-border bg-[#f1f6f6] px-2 py-1 text-center text-[10px] font-bold uppercase tracking-wider text-[#3a6668] last:border-r-0"
                                            >
                                                {grp.label}
                                            </th>
                                        ))}
                                    </tr>

                                    {/* Row 2: Day Number & Day Name */}
                                    <tr>
                                        {dateColumns.map((col) => (
                                            <th
                                                key={col.iso}
                                                className={cn(
                                                    'w-[34px] min-w-[34px] border-b border-r border-border/70 px-0.5 py-1.5 text-center font-bold tabular-nums last:border-r-0',
                                                    col.isToday
                                                        ? 'border-x-2 border-x-emerald-500 bg-emerald-600 text-white'
                                                        : col.holiday?.kind === 'national'
                                                          ? 'bg-rose-50 text-rose-700'
                                                          : col.holiday?.kind === 'cuti_bersama'
                                                            ? 'bg-amber-50 text-amber-800'
                                                            : col.isWeekend
                                                              ? 'bg-muted/70 text-muted-foreground/80'
                                                              : col.isPast
                                                                ? 'bg-card text-muted-foreground/70'
                                                                : 'bg-card text-foreground',
                                                )}
                                                title={
                                                    col.holiday
                                                        ? `${col.iso} — ${col.holiday.kind === 'national' ? 'Libur Nasional' : 'Cuti Bersama'}: ${col.holiday.name}`
                                                        : col.iso
                                                }
                                            >
                                                <div className="leading-none">{col.dayNum}</div>
                                                <div
                                                    className={cn(
                                                        'mt-0.5 text-[8.5px] font-semibold leading-none',
                                                        col.isToday
                                                            ? 'text-emerald-100'
                                                            : col.holiday?.kind === 'national'
                                                              ? 'text-rose-600'
                                                              : col.holiday?.kind === 'cuti_bersama'
                                                                ? 'text-amber-700'
                                                                : 'text-muted-foreground/75',
                                                    )}
                                                >
                                                    {col.holiday ? 'LBR' : col.dayName}
                                                </div>
                                            </th>
                                        ))}
                                    </tr>
                                </thead>

                                <tbody>
                                    {filteredProjects.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={3 + dateColumns.length}
                                                className="px-4 py-8 text-center text-xs text-muted-foreground"
                                            >
                                                Belum ada proyek yang sesuai filter.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredProjects.map((project, idx) => {
                                            const cellMap = projectCellMaps[project.id] || {};
                                            return (
                                                <tr
                                                    key={project.id}
                                                    className="group transition-colors hover:bg-background"
                                                >
                                                    <td className="sticky left-0 z-10 border-b border-r border-border bg-card px-2 py-2 text-center text-[10.5px] font-medium text-muted-foreground tabular-nums group-hover:bg-background">
                                                        {idx + 1}
                                                    </td>
                                                    <td className="sticky left-9 z-10 w-[190px] min-w-[190px] max-w-[190px] border-b border-r border-border bg-card px-3 py-2 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.06)] group-hover:bg-background">
                                                        <div className="min-w-0 overflow-hidden">
                                                            <Link
                                                                href={route('projects.show', project.id)}
                                                                className="block truncate text-[11.5px] font-semibold text-foreground hover:text-[#46797b] hover:underline"
                                                                title={`${project.name} (${project.client_name})`}
                                                            >
                                                                {project.name}
                                                            </Link>
                                                            <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                                                                <span className="truncate font-medium text-foreground/75">
                                                                    {project.pic || '-'}
                                                                </span>
                                                                <span>·</span>
                                                                <span className="truncate">
                                                                    {project.client_name}
                                                                </span>
                                                            </div>
                                                            {project.status !== 'final_review' &&
                                                                project.status !== 'done' &&
                                                                project.next_deadline &&
                                                                project.next_deadline > lastVisibleIso && (
                                                                    <span className="mt-0.5 block text-[9px] font-medium text-[#46797b]">
                                                                        Berikutnya: {formatShortDate(project.next_deadline)}
                                                                    </span>
                                                                )}
                                                        </div>
                                                    </td>
                                                    <td className="border-b border-r border-border px-1.5 py-2 text-center whitespace-nowrap">
                                                        <span
                                                            className={cn(
                                                                'inline-block rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold leading-none',
                                                                stageBadgeClass(
                                                                    project.active_stage,
                                                                    project.status,
                                                                ),
                                                            )}
                                                            title={project.active_stage}
                                                        >
                                                            {shortenStage(project.active_stage)}
                                                        </span>
                                                    </td>

                                                    {dateColumns.map((col, cIdx) => {
                                                        const cell = cellMap[col.iso];
                                                        const prevCell =
                                                            cIdx > 0 ? cellMap[dateColumns[cIdx - 1].iso] : undefined;
                                                        const nextCell =
                                                            cIdx < dateColumns.length - 1
                                                                ? cellMap[dateColumns[cIdx + 1].iso]
                                                                : undefined;

                                                        const isSelectedCell =
                                                            selectedCell?.project.id === project.id &&
                                                            selectedCell?.iso === col.iso;

                                                        const isDeadlinePill =
                                                            cell?.kind === 'deadline' ||
                                                            cell?.kind === 'deadline_internal';
                                                        const collidesHoliday = Boolean(col.holiday && isDeadlinePill);

                                                        const sameAsPrev =
                                                            cell && prevCell && prevCell.kind === cell.kind;
                                                        const sameAsNext =
                                                            cell && nextCell && nextCell.kind === cell.kind;

                                                        return (
                                                            <td
                                                                key={col.iso}
                                                                title={
                                                                    cell
                                                                        ? `${project.name} — ${cell.note}${col.holiday ? ` (⚠️ ${col.holiday.kind === 'national' ? 'Libur Nasional' : 'Cuti Bersama'}: ${col.holiday.name})` : ''}`
                                                                        : col.holiday
                                                                          ? `${col.holiday.kind === 'national' ? 'Libur Nasional' : 'Cuti Bersama'}: ${col.holiday.name}`
                                                                          : undefined
                                                                }
                                                                className={cn(
                                                                    'relative h-10 border-b border-r border-border/50 p-0 text-center align-middle last:border-r-0',
                                                                    col.isToday
                                                                        ? 'border-x-2 border-x-emerald-500/50 bg-emerald-50/45'
                                                                        : col.holiday?.kind === 'national'
                                                                          ? 'bg-rose-50/75'
                                                                          : col.holiday?.kind === 'cuti_bersama'
                                                                            ? 'bg-amber-50/65'
                                                                            : col.isWeekend
                                                                              ? 'bg-muted/45'
                                                                              : '',
                                                                    isSelectedCell &&
                                                                        'ring-2 ring-inset ring-foreground',
                                                                )}
                                                            >
                                                                {cell ? (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setSelectedCell(
                                                                                isSelectedCell
                                                                                    ? null
                                                                                    : {
                                                                                          project,
                                                                                          iso: col.iso,
                                                                                          stageName: cell.stageName,
                                                                                          note: cell.note,
                                                                                      },
                                                                            )
                                                                        }
                                                                        className={cn(
                                                                            'flex h-full w-full items-center justify-center transition',
                                                                            col.isPast && !isSelectedCell && 'opacity-50',
                                                                        )}
                                                                    >
                                                                        {isDeadlinePill ? (
                                                                            <span
                                                                                className={cn(
                                                                                    'relative inline-flex h-6 min-w-[26px] items-center justify-center rounded-md px-1 text-[9px] font-bold tracking-tight shadow-2xs transition hover:brightness-95',
                                                                                    cell.kind === 'deadline'
                                                                                        ? 'bg-rose-600 text-white'
                                                                                        : 'bg-amber-500 text-white',
                                                                                    collidesHoliday &&
                                                                                        'ring-2 ring-rose-900 ring-offset-1',
                                                                                )}
                                                                            >
                                                                                {cell.kind === 'deadline' ? 'DL' : 'RP'}
                                                                                {collidesHoliday && (
                                                                                    <span className="absolute -top-1.5 -right-1.5 flex size-3.5 items-center justify-center rounded-full bg-rose-950 text-[8px] font-black text-white">
                                                                                        !
                                                                                    </span>
                                                                                )}
                                                                            </span>
                                                                        ) : (
                                                                            /* Calm slim Gantt bar */
                                                                            <span
                                                                                className={cn(
                                                                                    'block h-3.5 w-full transition hover:brightness-95',
                                                                                    cell.kind === 'working'
                                                                                        ? 'bg-[#46797b]/25'
                                                                                        : cell.kind === 'review'
                                                                                          ? 'bg-violet-400/30'
                                                                                          : 'bg-sky-400/25',
                                                                                    !sameAsPrev && 'ml-1 rounded-l-full',
                                                                                    !sameAsNext && 'mr-1 rounded-r-full',
                                                                                )}
                                                                            />
                                                                        )}
                                                                    </button>
                                                                ) : null}
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Clicked Cell Detail Bar */}
                        {selectedCell && (
                            <div className="flex flex-col gap-2 rounded-xl border bg-muted/30 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-bold text-foreground">
                                        {selectedCell.project.name}
                                    </span>
                                    <span className="text-muted-foreground">·</span>
                                    <span className="font-semibold text-[#46797b]">
                                        {formatFullShortDate(selectedCell.iso)}
                                    </span>
                                    <span className="text-muted-foreground">·</span>
                                    <span className="text-foreground">{selectedCell.note}</span>
                                    {(() => {
                                        const h = getIndonesianHoliday(selectedCell.iso);
                                        if (!h) return null;
                                        return (
                                            <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[10.5px] font-semibold text-rose-800">
                                                <AlertTriangle className="size-3" />
                                                {h.kind === 'national' ? 'Libur Nasional' : 'Cuti Bersama'}: {h.name}
                                            </span>
                                        );
                                    })()}
                                </div>
                                <Link
                                    href={route('projects.show', selectedCell.project.id)}
                                    className="shrink-0 font-semibold text-[#46797b] hover:underline"
                                >
                                    Buka Detail Proyek →
                                </Link>
                            </div>
                        )}

                        {/* Structured Legend + Holiday Strip (2-tier clean layout so items never collide or wrap awkwardly) */}
                        <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200/70 bg-[#F8FAFB] px-3.5 py-2.5">
                            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate-600">
                                <span className="text-[10px] font-semibold tracking-[0.08em] text-slate-400 uppercase">
                                    Keterangan
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-medium">
                                    <span className="inline-flex h-[18px] min-w-[22px] items-center justify-center rounded bg-rose-600 px-1 text-[9px] font-bold tracking-tight text-white">
                                        DL
                                    </span>
                                    Deadline Desain
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-medium">
                                    <span className="inline-flex h-[18px] min-w-[22px] items-center justify-center rounded bg-amber-500 px-1 text-[9px] font-bold tracking-tight text-white">
                                        RP
                                    </span>
                                    Batas Respon
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-medium">
                                    <span className="h-2.5 w-5 rounded-full bg-[#46797b]/30" />
                                    Pengerjaan
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-medium">
                                    <span className="h-2.5 w-5 rounded-full bg-sky-400/35" />
                                    Respon Klien
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-medium">
                                    <span className="h-3.5 w-3.5 rounded border border-emerald-500 bg-emerald-50" />
                                    Hari Ini
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-medium">
                                    <span className="h-3.5 w-3.5 rounded border border-rose-300 bg-rose-50" />
                                    Libur Nasional
                                </span>
                            </div>

                            {visibleHolidays.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200/70 pt-2 text-[11px]">
                                    <span className="mr-1 text-[10px] font-semibold tracking-[0.08em] text-rose-600/80 uppercase">
                                        Libur &amp; Cuti
                                    </span>
                                    {visibleHolidays.map((h) => (
                                        <span
                                            key={h.date}
                                            title={`${formatShortDate(h.date)} — ${h.name}`}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-0.5 text-[10.5px] font-medium',
                                                h.kind === 'cuti_bersama'
                                                    ? 'bg-amber-50 text-amber-900 ring-1 ring-amber-200/90'
                                                    : 'bg-rose-50 text-rose-800 ring-1 ring-rose-200/90',
                                            )}
                                        >
                                            <strong className="shrink-0 font-mono text-[10px]">
                                                {formatShortDate(h.date)}
                                            </strong>
                                            <span className="max-w-[260px] truncate">{h.name}</span>
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                ))}
        </section>
    );
}
