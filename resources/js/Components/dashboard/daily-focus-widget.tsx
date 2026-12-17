import { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    ArrowUpRight,
    Check,
    CheckCircle2,
    Circle,
    Clock,
    FolderKanban,
    ListTodo,
    Pencil,
    Plus,
    Repeat,
    Trash2,
    X,
} from 'lucide-react';
import { type Role } from '@/lib/studio-data';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

export interface DailyTaskItem {
    id: number;
    user_id: number;
    work_date: string;
    title: string;
    status: 'in_progress' | 'review' | 'done' | 'carried_over';
    review_target?: 'pm' | 'owner' | null;
    notes?: string | null;
    is_carried_over?: boolean;
    project_id?: number | null;
    project_name?: string | null;
    project_task_id?: number | null;
    project_task_title?: string | null;
    project_task_status?: string | null;
    assigned_by_name?: string | null;
    completed_at?: string | null;
}

export interface AccessibleProjectWithTasks {
    id: number;
    name: string;
    client_name?: string | null;
    tasks: { id: number; title: string; status: string }[];
}

export function DailyFocusWidget({
    role,
    variant = 'compact',
}: {
    role: Role;
    variant?: 'compact' | 'wide';
}) {
    const pageProps = usePage<
        PageProps & {
            todayDailyTasks?: DailyTaskItem[];
            dailyTaskProjects?: AccessibleProjectWithTasks[];
        }
    >().props;

    const tasks = pageProps.todayDailyTasks ?? [];
    const projects = pageProps.dailyTaskProjects ?? [];

    const [title, setTitle] = useState('');
    const [projectId, setProjectId] = useState<string>('');
    const [submitting, setSubmitting] = useState(false);

    // Inline edit state (fix typos without deleting)
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editTitle, setEditTitle] = useState('');
    const [editProjectId, setEditProjectId] = useState<string>('');
    const [savingEdit, setSavingEdit] = useState(false);

    const doneCount = tasks.filter((t) => t.status === 'done').length;
    const isWide = variant === 'wide';
    const completionPct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;
    const visibleLimit = isWide ? 8 : 6;

    const handleQuickAdd = (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim()) return;
        setSubmitting(true);
        router.post(
            route('daily-tasks.store'),
            {
                title: title.trim(),
                project_id: projectId ? Number(projectId) : null,
            },
            {
                preserveScroll: true,
                onSuccess: () => setTitle(''),
                onFinish: () => setSubmitting(false),
            },
        );
    };

    const startEditing = (task: DailyTaskItem) => {
        setEditingId(task.id);
        setEditTitle(task.title);
        setEditProjectId(task.project_id ? String(task.project_id) : '');
    };

    const cancelEditing = () => {
        setEditingId(null);
        setEditTitle('');
        setEditProjectId('');
    };

    const handleSaveEdit = (e: React.FormEvent, taskId: number) => {
        e.preventDefault();
        if (!editTitle.trim()) return;
        setSavingEdit(true);
        router.patch(
            route('daily-tasks.update', taskId),
            {
                title: editTitle.trim(),
                project_id: editProjectId ? Number(editProjectId) : null,
            },
            {
                preserveScroll: true,
                onSuccess: () => cancelEditing(),
                onFinish: () => setSavingEdit(false),
            },
        );
    };

    const handleToggleDone = (task: DailyTaskItem) => {
        const nextStatus = task.status === 'done' ? 'in_progress' : 'done';
        router.patch(
            route('daily-tasks.update', task.id),
            { status: nextStatus },
            { preserveScroll: true },
        );
    };

    const handleDelete = (task: DailyTaskItem) => {
        router.delete(route('daily-tasks.destroy', task.id), { preserveScroll: true });
    };

    return (
        <section
            aria-labelledby="daily-focus-title"
            className="flex h-full flex-col rounded-[22px] border border-slate-200/70 bg-white shadow-sm"
        >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF2F3] text-[#46797B]">
                        <ListTodo strokeWidth={1.65} className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                        <h2
                            id="daily-focus-title"
                            className={cn(
                                'font-semibold text-[#151A1C]',
                                isWide ? 'text-[15px]' : 'text-sm',
                            )}
                        >
                            Fokus Kerja Hari Ini
                        </h2>
                        <p className="text-[11px] text-slate-400">
                            {tasks.length === 0
                                ? 'Catat rencana kerja harian Anda di sini'
                                : `${doneCount} dari ${tasks.length} to-do hari ini selesai`}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    {isWide && tasks.length > 0 && (
                        <div className="hidden items-center gap-2 rounded-full bg-[#F6F8F9] px-3 py-1 sm:flex">
                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
                                <div
                                    className="h-full rounded-full bg-[#46797B] transition-all"
                                    style={{ width: `${completionPct}%` }}
                                />
                            </div>
                            <span className="font-mono text-[11px] font-semibold text-[#24494B] tabular-nums">
                                {completionPct}%
                            </span>
                        </div>
                    )}
                    <Link
                        href={route('daily-tasks.index')}
                        className="inline-flex items-center gap-1 rounded-full bg-[#EAF2F3] px-3 py-1.5 text-xs font-semibold text-[#2E5557] transition hover:bg-[#46797B] hover:text-white"
                    >
                        <span>{role === 'admin' ? 'Kerja Tim' : 'Kelola'}</span>
                        <ArrowUpRight strokeWidth={1.65} className="h-3.5 w-3.5" />
                    </Link>
                </div>
            </div>

            <div className={cn('flex flex-1 flex-col gap-3', isWide ? 'p-5' : 'p-4')}>
                {/* Quick add: sleek 1-row bar when wide, compact 2-row when half-width */}
                <form
                    onSubmit={handleQuickAdd}
                    className={cn(
                        'flex flex-col gap-2',
                        isWide && 'sm:flex-row sm:items-center',
                    )}
                >
                    <select
                        value={projectId}
                        onChange={(e) => setProjectId(e.target.value)}
                        aria-label="Pilih proyek atau umum"
                        className={cn(
                            'rounded-full border border-slate-200/80 bg-[#F6F8F9] px-3.5 text-xs text-slate-700 outline-none focus:border-[#46797B] focus:ring-2 focus:ring-[#46797B]/20',
                            isWide ? 'h-10 w-full sm:w-56 sm:shrink-0' : 'h-9 w-full',
                        )}
                    >
                        <option value="">Umum / Internal Divisi</option>
                        {projects.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.name}
                            </option>
                        ))}
                    </select>
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Tulis rencana kerja atau to-do hari ini..."
                            className={cn(
                                'min-w-0 flex-1 rounded-full border border-slate-200/80 bg-white px-4 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#46797B] focus:ring-2 focus:ring-[#46797B]/20',
                                isWide ? 'h-10' : 'h-9',
                            )}
                        />
                        <button
                            type="submit"
                            disabled={submitting || !title.trim()}
                            className={cn(
                                'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#46797B] text-xs font-semibold text-white transition-colors hover:bg-[#3A6567] disabled:opacity-50',
                                isWide ? 'h-10 px-4' : 'h-9 px-3.5',
                            )}
                        >
                            <Plus strokeWidth={1.75} className="h-3.5 w-3.5" />
                            Tambah
                        </button>
                    </div>
                </form>

                {/* Task list */}
                {tasks.length === 0 ? (
                    <div
                        className={cn(
                            'rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFB] px-4 text-center text-xs text-slate-500',
                            isWide ? 'py-8' : 'py-5',
                        )}
                    >
                        Belum ada to-do hari ini. Ketik langsung di kolom atas atau buka halaman{' '}
                        <Link href={route('daily-tasks.index')} className="font-semibold text-[#46797B] hover:underline">
                            {role === 'admin' ? 'Kerja Tim' : 'Kerja Hari Ini'}
                        </Link>
                        .
                    </div>
                ) : (
                    <>
                        <ul
                            className={cn(
                                'divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-100 bg-[#F8FAFB]',
                                isWide ? 'max-h-[300px]' : 'max-h-[260px]',
                            )}
                        >
                            {tasks.slice(0, visibleLimit).map((task) => {
                                const isDone = task.status === 'done';
                                const isReview = task.status === 'review';
                                const isCarried = task.status === 'carried_over';
                                const isEditing = editingId === task.id;

                                if (isEditing) {
                                    return (
                                        <li key={task.id} className="bg-muted/30 px-3.5 py-2.5 text-xs">
                                            <form
                                                onSubmit={(e) => handleSaveEdit(e, task.id)}
                                                className="flex flex-col gap-2 sm:flex-row sm:items-center"
                                            >
                                                <select
                                                    value={editProjectId}
                                                    onChange={(e) => setEditProjectId(e.target.value)}
                                                    aria-label="Ubah proyek to-do"
                                                    className="h-8 rounded-md border bg-background px-2 text-xs outline-none focus-visible:border-ring sm:w-44"
                                                >
                                                    <option value="">Umum / Internal Divisi</option>
                                                    {projects.map((p) => (
                                                        <option key={p.id} value={p.id}>
                                                            {p.name}
                                                        </option>
                                                    ))}
                                                </select>
                                                <input
                                                    type="text"
                                                    autoFocus
                                                    value={editTitle}
                                                    onChange={(e) => setEditTitle(e.target.value)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Escape') {
                                                            cancelEditing();
                                                        }
                                                    }}
                                                    placeholder="Perbaiki judul to-do..."
                                                    className="h-8 flex-1 rounded-md border bg-background px-2.5 text-xs outline-none focus-visible:border-ring"
                                                />
                                                <div className="flex items-center justify-end gap-1">
                                                    <button
                                                        type="submit"
                                                        disabled={savingEdit || !editTitle.trim()}
                                                        title="Simpan perubahan"
                                                        className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                                                    >
                                                        <Check className="size-3.5" />
                                                        Simpan
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={cancelEditing}
                                                        title="Batal edit"
                                                        className="inline-flex h-8 items-center rounded-md border bg-background px-2 text-xs text-muted-foreground hover:bg-muted"
                                                    >
                                                        <X className="size-3.5" />
                                                    </button>
                                                </div>
                                            </form>
                                        </li>
                                    );
                                }

                                return (
                                    <li
                                        key={task.id}
                                        className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs"
                                    >
                                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                            <button
                                                type="button"
                                                onClick={() => handleToggleDone(task)}
                                                title={isDone ? 'Tandai belum selesai' : 'Tandai selesai'}
                                                className="mt-0.5 shrink-0 text-muted-foreground transition-colors hover:text-primary"
                                            >
                                                {isDone ? (
                                                    <CheckCircle2 className="size-4 text-success" />
                                                ) : (
                                                    <Circle className="size-4" />
                                                )}
                                            </button>
                                            <div className="min-w-0 flex-1">
                                                <p
                                                    className={cn(
                                                        'font-medium leading-snug',
                                                        isDone && 'text-muted-foreground line-through',
                                                    )}
                                                >
                                                    {task.title}
                                                </p>
                                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                                                    {task.project_name ? (
                                                        <span className="inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-px font-medium text-primary">
                                                            <FolderKanban className="size-2.5" />
                                                            {task.project_name}
                                                        </span>
                                                    ) : (
                                                        <span className="rounded bg-muted px-1.5 py-px">Umum</span>
                                                    )}
                                                    {task.project_task_title && (
                                                        <span className="truncate rounded bg-accent px-1.5 py-px text-accent-foreground">
                                                            Sub-task: {task.project_task_title}
                                                        </span>
                                                    )}
                                                    {task.is_carried_over && (
                                                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-px font-medium text-amber-800">
                                                            <Repeat className="size-2.5" />
                                                            Lanjutan Kemarin
                                                        </span>
                                                    )}
                                                    {isReview && (
                                                        <span
                                                            className={cn(
                                                                'inline-flex items-center gap-0.5 rounded px-1.5 py-px font-medium',
                                                                task.review_target === 'owner'
                                                                    ? 'bg-indigo-100 text-indigo-800'
                                                                    : 'bg-purple-100 text-purple-800',
                                                            )}
                                                        >
                                                            <Clock className="size-2.5" />
                                                            {task.review_target === 'owner'
                                                                ? 'Review Owner'
                                                                : 'Review PM'}
                                                        </span>
                                                    )}
                                                    {isCarried && (
                                                        <span className="rounded bg-amber-50 px-1.5 py-px text-amber-700">
                                                            Dilanjutkan Besok
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-0.5">
                                            <button
                                                type="button"
                                                onClick={() => startEditing(task)}
                                                title="Edit teks to-do"
                                                className="rounded p-1 text-muted-foreground/70 hover:bg-muted hover:text-foreground"
                                            >
                                                <Pencil className="size-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(task)}
                                                title="Hapus to-do"
                                                className="rounded p-1 text-muted-foreground/70 hover:bg-destructive/10 hover:text-destructive"
                                            >
                                                <Trash2 className="size-3.5" />
                                            </button>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                        {tasks.length > visibleLimit && (
                            <Link
                                href={route('daily-tasks.index')}
                                className="text-center text-xs font-semibold text-[#46797B] hover:underline"
                            >
                                Lihat {tasks.length - visibleLimit} to-do lainnya →
                            </Link>
                        )}
                    </>
                )}
            </div>
        </section>
    );
}
