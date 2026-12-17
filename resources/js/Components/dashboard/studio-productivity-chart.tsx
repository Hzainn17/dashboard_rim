import { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

export type ProjectProgressBarItem = {
    id: number;
    name: string;
    short_label: string;
    client_name: string;
    phase: string;
    pic_name: string;
    progress_percent: number;
    days_left: number | null;
    is_field: boolean;
};

export type TeamWorkloadBarItem = {
    id: number;
    name: string;
    short_name: string;
    active_projects_count: number;
    avg_progress: number;
};

export function StudioProductivityChart() {
    const {
        projectProgressChart = [],
        teamWorkloadChart = [],
    } = usePage<
        PageProps & {
            projectProgressChart?: ProjectProgressBarItem[];
            teamWorkloadChart?: TeamWorkloadBarItem[];
        }
    >().props;

    const [mode, setMode] = useState<'projects' | 'workload'>('projects');
    const [selectedIdx, setSelectedIdx] = useState<number>(0);

    const activeProjects = projectProgressChart;
    const activeWorkload = teamWorkloadChart;

    const safeProjectIdx = Math.min(selectedIdx, Math.max(0, activeProjects.length - 1));
    const safeWorkloadIdx = Math.min(selectedIdx, Math.max(0, activeWorkload.length - 1));

    const selectedProject = activeProjects[safeProjectIdx] ?? null;
    const selectedMember = activeWorkload[safeWorkloadIdx] ?? null;

    const maxWorkload = Math.max(
        5,
        ...activeWorkload.map((m) => m.active_projects_count),
    );
    const workloadTicks = [
        maxWorkload,
        Math.round((maxWorkload * 3) / 4),
        Math.round(maxWorkload / 2),
        Math.round(maxWorkload / 4),
        0,
    ];
    const progressTicks = [100, 75, 50, 25, 0];

    const switchMode = (nextMode: 'projects' | 'workload') => {
        setMode(nextMode);
        setSelectedIdx(0);
    };

    const projectHref = selectedProject
        ? route(
              selectedProject.is_field ? 'projects.field.show' : 'projects.show',
              selectedProject.id,
          )
        : route('projects.index');

    return (
        <section
            aria-labelledby="productivity-chart-title"
            className="flex flex-col rounded-[22px] border border-slate-200/70 bg-white p-5 shadow-sm sm:p-6"
        >
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <h2
                        id="productivity-chart-title"
                        className="text-[15px] font-semibold text-[#151A1C]"
                    >
                        {mode === 'projects'
                            ? 'Progres Proyek Aktif'
                            : 'Beban Proyek per Tim'}
                    </h2>
                    <p className="mt-0.5 truncate text-[11.5px] text-slate-400">
                        {mode === 'projects' ? (
                            selectedProject ? (
                                <>
                                    <span className="font-medium text-slate-600">
                                        {selectedProject.name}
                                    </span>{' '}
                                    · Tahap {selectedProject.phase} · PIC {selectedProject.pic_name}
                                </>
                            ) : (
                                'Belum ada proyek aktif yang tercatat'
                            )
                        ) : selectedMember ? (
                            <>
                                <span className="font-medium text-slate-600">
                                    {selectedMember.name}
                                </span>{' '}
                                · {selectedMember.active_projects_count} proyek aktif · rata-rata{' '}
                                {selectedMember.avg_progress}%
                            </>
                        ) : (
                            'Belum ada penugasan proyek tim'
                        )}
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <div
                        role="tablist"
                        aria-label="Mode grafik"
                        className="inline-flex rounded-full border border-slate-200/80 bg-[#F6F8F9] p-0.5"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === 'projects'}
                            onClick={() => switchMode('projects')}
                            className={cn(
                                'rounded-full px-3 py-1 text-[11px] font-semibold transition-colors',
                                mode === 'projects'
                                    ? 'bg-[#162328] text-white shadow-sm'
                                    : 'text-slate-500 hover:text-[#151A1C]',
                            )}
                        >
                            Proyek
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === 'workload'}
                            onClick={() => switchMode('workload')}
                            className={cn(
                                'rounded-full px-3 py-1 text-[11px] font-semibold transition-colors',
                                mode === 'workload'
                                    ? 'bg-[#162328] text-white shadow-sm'
                                    : 'text-slate-500 hover:text-[#151A1C]',
                            )}
                        >
                            Beban Tim
                        </button>
                    </div>

                    {mode === 'projects' && selectedProject && (
                        <Link
                            href={projectHref}
                            className="inline-flex h-8 items-center gap-1 rounded-full bg-[#EAF2F3] px-3 text-[11px] font-semibold text-[#2E5557] transition hover:bg-[#46797B] hover:text-white"
                        >
                            Buka
                            <ArrowUpRight strokeWidth={1.75} className="h-3 w-3" />
                        </Link>
                    )}
                </div>
            </div>

            {mode === 'projects' ? (
                activeProjects.length === 0 ? (
                    <div className="mt-5 flex h-[180px] items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-[#F6F8F9] text-xs text-slate-400">
                        Belum ada proyek aktif untuk ditampilkan.
                    </div>
                ) : (
                    <div className="relative mt-2 pt-14">
                        <div className="flex items-stretch gap-3">
                            <div className="hidden h-[172px] w-8 shrink-0 flex-col justify-between text-right text-[10.5px] font-medium text-slate-400 tabular-nums sm:flex">
                                {progressTicks.map((tick) => (
                                    <span key={tick}>{tick}%</span>
                                ))}
                            </div>

                            <div className="relative flex-1">
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-x-0 top-0 flex h-[172px] flex-col justify-between"
                                >
                                    {progressTicks.map((tick) => (
                                        <div
                                            key={tick}
                                            className="w-full border-t border-dashed border-slate-100"
                                        />
                                    ))}
                                </div>

                                <div
                                    className="relative z-10 grid items-end gap-2 sm:gap-3"
                                    style={{
                                        gridTemplateColumns: `repeat(${activeProjects.length}, minmax(0, 1fr))`,
                                    }}
                                >
                                    {activeProjects.map((proj, idx) => {
                                        const isSelected = idx === safeProjectIdx;
                                        const heightPct = Math.max(
                                            18,
                                            Math.min(100, proj.progress_percent),
                                        );
                                        const tooltipAlign =
                                            idx === 0
                                                ? 'left-0 translate-x-0'
                                                : idx === activeProjects.length - 1
                                                ? 'right-0 translate-x-0'
                                                : 'left-1/2 -translate-x-1/2';

                                        return (
                                            <div
                                                key={proj.id}
                                                className="flex flex-col items-center gap-2"
                                            >
                                                <div className="relative flex h-[172px] w-full items-end justify-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => setSelectedIdx(idx)}
                                                        style={{ height: `${heightPct}%` }}
                                                        className={cn(
                                                            'group relative flex w-full max-w-[38px] justify-center rounded-t-[13px] rounded-b-[9px] pt-2 transition-all duration-200 outline-none',
                                                            isSelected
                                                                ? 'bg-[#162328] shadow-md shadow-slate-900/20'
                                                                : 'bg-[#D8E7E8] hover:bg-[#C2D9DB]',
                                                        )}
                                                        title={`${proj.name} (${proj.progress_percent}%)`}
                                                    >
                                                        {isSelected && (
                                                            <div
                                                                className={cn(
                                                                    'pointer-events-none absolute -top-2.5 z-30 -translate-y-full rounded-xl bg-[#46797B] px-3 py-1.5 text-center text-white shadow-lg shadow-[#162328]/20',
                                                                    tooltipAlign,
                                                                )}
                                                            >
                                                                <p className="max-w-[140px] truncate text-[10px] font-medium text-[#D8EAEA]">
                                                                    {proj.phase}
                                                                </p>
                                                                <p className="text-xs font-bold whitespace-nowrap tabular-nums">
                                                                    {proj.progress_percent}%
                                                                    {proj.days_left !== null && (
                                                                        <span className="ml-1 font-normal text-[#D8EAEA]">
                                                                            ·{' '}
                                                                            {proj.days_left < 0
                                                                                ? `Lewat ${Math.abs(proj.days_left)}h`
                                                                                : `H-${proj.days_left}`}
                                                                        </span>
                                                                    )}
                                                                </p>
                                                            </div>
                                                        )}
                                                        <span
                                                            className={cn(
                                                                'h-1.5 w-1.5 rounded-full transition-transform group-hover:scale-125',
                                                                isSelected
                                                                    ? 'bg-[#8EC2C4]'
                                                                    : 'bg-[#162328]',
                                                            )}
                                                        />
                                                    </button>
                                                </div>

                                                <span
                                                    className={cn(
                                                        'max-w-full truncate text-[10.5px] font-medium',
                                                        isSelected
                                                            ? 'font-semibold text-[#151A1C]'
                                                            : 'text-slate-400',
                                                    )}
                                                >
                                                    {proj.short_label}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                )
            ) : activeWorkload.length === 0 ? (
                <div className="mt-5 flex h-[180px] items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-[#F6F8F9] text-xs text-slate-400">
                    Belum ada data beban kerja tim.
                </div>
            ) : (
                <div className="relative mt-2 pt-14">
                    <div className="flex items-stretch gap-3">
                        <div className="hidden h-[172px] w-7 shrink-0 flex-col justify-between text-right text-[10.5px] font-medium text-slate-400 tabular-nums sm:flex">
                            {workloadTicks.map((tick, i) => (
                                <span key={i}>{tick}</span>
                            ))}
                        </div>

                        <div className="relative flex-1">
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 top-0 flex h-[172px] flex-col justify-between"
                            >
                                {workloadTicks.map((_, i) => (
                                    <div
                                        key={i}
                                        className="w-full border-t border-dashed border-slate-100"
                                    />
                                ))}
                            </div>

                            <div
                                className="relative z-10 grid items-end gap-2 sm:gap-3"
                                style={{
                                    gridTemplateColumns: `repeat(${activeWorkload.length}, minmax(0, 1fr))`,
                                }}
                            >
                                {activeWorkload.map((member, idx) => {
                                    const isSelected = idx === safeWorkloadIdx;
                                    const heightPct = Math.max(
                                        20,
                                        Math.min(
                                            100,
                                            Math.round(
                                                (member.active_projects_count / maxWorkload) * 100,
                                            ),
                                        ),
                                    );
                                    const tooltipAlign =
                                        idx === 0
                                            ? 'left-0 translate-x-0'
                                            : idx === activeWorkload.length - 1
                                            ? 'right-0 translate-x-0'
                                            : 'left-1/2 -translate-x-1/2';

                                    return (
                                        <div
                                            key={member.id}
                                            className="flex flex-col items-center gap-2"
                                        >
                                            <div className="relative flex h-[172px] w-full items-end justify-center">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedIdx(idx)}
                                                    style={{ height: `${heightPct}%` }}
                                                    className={cn(
                                                        'group relative flex w-full max-w-[38px] justify-center rounded-t-[13px] rounded-b-[9px] pt-2 transition-all duration-200 outline-none',
                                                        isSelected
                                                            ? 'bg-[#162328] shadow-md shadow-slate-900/20'
                                                            : 'bg-[#D8E7E8] hover:bg-[#C2D9DB]',
                                                    )}
                                                    title={`${member.name}: ${member.active_projects_count} proyek aktif`}
                                                >
                                                    {isSelected && (
                                                        <div
                                                            className={cn(
                                                                'pointer-events-none absolute -top-2.5 z-30 -translate-y-full rounded-xl bg-[#46797B] px-3 py-1.5 text-center text-white shadow-lg shadow-[#162328]/20',
                                                                tooltipAlign,
                                                            )}
                                                        >
                                                            <p className="text-[10px] font-medium whitespace-nowrap text-[#D8EAEA]">
                                                                {member.short_name}
                                                            </p>
                                                            <p className="text-xs font-bold whitespace-nowrap tabular-nums">
                                                                {member.active_projects_count} Proyek
                                                            </p>
                                                        </div>
                                                    )}
                                                    <span
                                                        className={cn(
                                                            'h-1.5 w-1.5 rounded-full transition-transform group-hover:scale-125',
                                                            isSelected
                                                                ? 'bg-[#8EC2C4]'
                                                                : 'bg-[#162328]',
                                                        )}
                                                    />
                                                </button>
                                            </div>

                                            <span
                                                className={cn(
                                                    'max-w-full truncate text-[10.5px] font-medium',
                                                    isSelected
                                                        ? 'font-semibold text-[#151A1C]'
                                                        : 'text-slate-400',
                                                )}
                                            >
                                                {member.short_name}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
