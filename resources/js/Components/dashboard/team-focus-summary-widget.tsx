import { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import {
    ArrowUpRight,
    CheckCircle2,
    CircleDot,
    ClipboardList,
    Clock,
    FolderKanban,
    Repeat,
    Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';
import { MemberAvatar } from './member-avatar';

export type TeamFocusTaskItem = {
    id: number;
    title: string;
    status: 'in_progress' | 'review' | 'done' | 'carried_over' | string;
    review_target?: 'pm' | 'owner' | null;
    project_name?: string | null;
};

export type TeamFocusMemberSummary = {
    id: number;
    name: string;
    photo_url?: string | null;
    position: string;
    department: string;
    total_count: number;
    done_count: number;
    review_count: number;
    tasks: TeamFocusTaskItem[];
};

export type TeamDailyFocusSummaryData = {
    total_staff_count: number;
    staff_with_plan_count: number;
    missing_plan_count: number;
    total_tasks_count: number;
    done_count: number;
    review_count: number;
    members: TeamFocusMemberSummary[];
};

export function TeamFocusSummaryWidget() {
    const { teamDailyFocusSummary } = usePage<
        PageProps & { teamDailyFocusSummary?: TeamDailyFocusSummaryData | null }
    >().props;

    const [filter, setFilter] = useState<'all' | 'filled' | 'review'>('all');

    const summary: TeamDailyFocusSummaryData = teamDailyFocusSummary ?? {
        total_staff_count: 0,
        staff_with_plan_count: 0,
        missing_plan_count: 0,
        total_tasks_count: 0,
        done_count: 0,
        review_count: 0,
        members: [],
    };

    const filteredMembers = summary.members.filter((m) => {
        if (filter === 'filled') {
            return m.total_count > 0;
        }
        if (filter === 'review') {
            return m.review_count > 0;
        }
        return true;
    });

    const completionPct =
        summary.total_tasks_count > 0
            ? Math.round((summary.done_count / summary.total_tasks_count) * 100)
            : 0;

    return (
        <section
            aria-labelledby="team-focus-summary-title"
            className="flex h-full flex-col rounded-[22px] border border-slate-200/70 bg-white shadow-sm"
        >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF2F3] text-[#46797B]">
                        <ClipboardList strokeWidth={1.65} className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                        <h2
                            id="team-focus-summary-title"
                            className="truncate text-sm font-semibold text-[#151A1C]"
                        >
                            Rangkuman Kerja Tim
                        </h2>
                        <p className="truncate text-[11px] text-slate-400">
                            {summary.staff_with_plan_count}/{summary.total_staff_count} karyawan isi fokus hari ini
                        </p>
                    </div>
                </div>
                <Link
                    href={route('daily-tasks.index')}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EAF2F3] px-3 py-1.5 text-xs font-semibold text-[#2E5557] transition hover:bg-[#46797B] hover:text-white"
                >
                    <span>Kerja Tim</span>
                    <ArrowUpRight strokeWidth={1.65} className="h-3.5 w-3.5" />
                </Link>
            </div>

            <div className="flex flex-1 flex-col gap-3.5 p-4 sm:p-5">
                {/* 3 Compact KPI Chips */}
                <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-2xl border border-slate-100 bg-[#F6F8F9] px-3 py-2.5">
                        <p className="text-[10px] font-medium text-slate-400">Selesai</p>
                        <p className="mt-0.5 font-mono text-sm font-semibold text-[#151A1C] tabular-nums">
                            {summary.done_count}/{summary.total_tasks_count}
                            <span className="ml-1 text-[10px] font-medium text-[#46797B]">
                                {completionPct}%
                            </span>
                        </p>
                    </div>
                    <div
                        className={cn(
                            'rounded-2xl border px-3 py-2.5',
                            summary.review_count > 0
                                ? 'border-indigo-200/80 bg-indigo-50/60'
                                : 'border-slate-100 bg-[#F6F8F9]',
                        )}
                    >
                        <p className="text-[10px] font-medium text-slate-400">Review</p>
                        <p
                            className={cn(
                                'mt-0.5 font-mono text-sm font-semibold tabular-nums',
                                summary.review_count > 0 ? 'text-indigo-700' : 'text-[#151A1C]',
                            )}
                        >
                            {summary.review_count}{' '}
                            <span className="font-sans text-[10px] font-normal text-slate-400">
                                tugas
                            </span>
                        </p>
                    </div>
                    <div
                        className={cn(
                            'rounded-2xl border px-3 py-2.5',
                            summary.missing_plan_count > 0
                                ? 'border-amber-200/80 bg-amber-50/50'
                                : 'border-slate-100 bg-[#F6F8F9]',
                        )}
                    >
                        <p className="text-[10px] font-medium text-slate-400">Belum Isi</p>
                        <p
                            className={cn(
                                'mt-0.5 font-mono text-sm font-semibold tabular-nums',
                                summary.missing_plan_count > 0 ? 'text-amber-800' : 'text-[#151A1C]',
                            )}
                        >
                            {summary.missing_plan_count}{' '}
                            <span className="font-sans text-[10px] font-normal text-slate-400">
                                orang
                            </span>
                        </p>
                    </div>
                </div>

                {/* Filter Pills */}
                <div
                    role="tablist"
                    aria-label="Filter rangkuman kerja tim"
                    className="inline-flex w-fit rounded-full border border-slate-200/80 bg-[#F6F8F9] p-0.5"
                >
                    {(
                        [
                            { id: 'all', label: `Semua (${summary.total_staff_count})` },
                            { id: 'filled', label: `Ada Tugas (${summary.staff_with_plan_count})` },
                            { id: 'review', label: `Review (${summary.review_count})` },
                        ] as const
                    ).map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={filter === item.id}
                            onClick={() => setFilter(item.id)}
                            className={cn(
                                'rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
                                filter === item.id
                                    ? 'bg-[#162328] text-white shadow-sm'
                                    : 'text-slate-500 hover:text-[#151A1C]',
                            )}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>

                {/* Team Member Task List */}
                {filteredMembers.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFB] px-4 py-8 text-center">
                        <Users strokeWidth={1.5} className="mb-1.5 h-5 w-5 text-slate-300" aria-hidden="true" />
                        <p className="text-xs font-medium text-slate-500">
                            {filter === 'review'
                                ? 'Tidak ada tugas yang menunggu review saat ini.'
                                : filter === 'filled'
                                ? 'Belum ada karyawan yang mengisi fokus kerja hari ini.'
                                : 'Belum ada data karyawan aktif.'}
                        </p>
                    </div>
                ) : (
                    <ul className="flex max-h-[290px] flex-col gap-2.5 overflow-y-auto pr-0.5">
                        {filteredMembers.map((member) => {
                            const visibleTasks = member.tasks.slice(0, 3);
                            const remainingTasks = Math.max(0, member.tasks.length - visibleTasks.length);
                            const allDone =
                                member.total_count > 0 && member.done_count === member.total_count;

                            return (
                                <li
                                    key={member.id}
                                    className="rounded-2xl border border-slate-100 bg-[#F8FAFB] px-3.5 py-3"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex min-w-0 items-center gap-2.5">
                                            <MemberAvatar
                                                id={member.id}
                                                name={member.name}
                                                photoUrl={member.photo_url}
                                                className="size-7 ring-white"
                                            />
                                            <div className="min-w-0">
                                                <p className="truncate text-xs font-semibold text-[#151A1C]">
                                                    {member.name}
                                                </p>
                                                <p className="truncate text-[10.5px] text-slate-400">
                                                    {member.department} · {member.position}
                                                </p>
                                            </div>
                                        </div>

                                        {member.total_count === 0 ? (
                                            <span className="shrink-0 rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                                                Belum isi
                                            </span>
                                        ) : allDone ? (
                                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EAF2F3] px-2 py-0.5 text-[10px] font-semibold text-[#24494B]">
                                                <CheckCircle2 strokeWidth={1.75} className="h-3 w-3" />
                                                {member.done_count}/{member.total_count}
                                            </span>
                                        ) : (
                                            <span className="shrink-0 rounded-full bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-600 ring-1 ring-slate-200/80 tabular-nums">
                                                {member.done_count}/{member.total_count}
                                            </span>
                                        )}
                                    </div>

                                    {member.total_count > 0 && (
                                        <ul className="mt-2.5 flex flex-col gap-1.5 border-t border-slate-200/60 pt-2">
                                            {visibleTasks.map((task) => {
                                                const isDone = task.status === 'done';
                                                const isReview = task.status === 'review';
                                                const isCarried = task.status === 'carried_over';

                                                return (
                                                    <li
                                                        key={task.id}
                                                        className="flex items-start justify-between gap-2 text-[11.5px]"
                                                    >
                                                        <div className="flex min-w-0 flex-1 items-start gap-1.5">
                                                            {isDone ? (
                                                                <CheckCircle2
                                                                    strokeWidth={1.75}
                                                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                                                                />
                                                            ) : isReview ? (
                                                                <Clock
                                                                    strokeWidth={1.75}
                                                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600"
                                                                />
                                                            ) : isCarried ? (
                                                                <Repeat
                                                                    strokeWidth={1.75}
                                                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
                                                                />
                                                            ) : (
                                                                <CircleDot
                                                                    strokeWidth={1.75}
                                                                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#46797B]"
                                                                />
                                                            )}
                                                            <div className="min-w-0 flex-1">
                                                                <p
                                                                    className={cn(
                                                                        'truncate leading-snug',
                                                                        isDone
                                                                            ? 'text-slate-400 line-through'
                                                                            : 'font-medium text-slate-700',
                                                                    )}
                                                                >
                                                                    {task.title}
                                                                </p>
                                                                {task.project_name && (
                                                                    <p className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate text-[10px] text-[#46797B]">
                                                                        <FolderKanban
                                                                            strokeWidth={1.65}
                                                                            className="h-2.5 w-2.5 shrink-0"
                                                                        />
                                                                        <span className="truncate">
                                                                            {task.project_name}
                                                                        </span>
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                        {isReview && (
                                                            <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-px text-[9.5px] font-semibold text-indigo-700">
                                                                {task.review_target === 'owner'
                                                                    ? 'Review Owner'
                                                                    : 'Review PM'}
                                                            </span>
                                                        )}
                                                    </li>
                                                );
                                            })}
                                            {remainingTasks > 0 && (
                                                <li>
                                                    <Link
                                                        href={route('daily-tasks.index')}
                                                        className="text-[11px] font-semibold text-[#46797B] hover:underline"
                                                    >
                                                        +{remainingTasks} tugas lainnya →
                                                    </Link>
                                                </li>
                                            )}
                                        </ul>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </section>
    );
}
