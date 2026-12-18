import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Kanban,
  LayoutDashboard,
  ListTodo,
  CalendarClock,
  CalendarDays,
  ShieldCheck,
  BookOpen,
  Flame,
  Target,
  Plus,
  Search,
  CheckCircle2,
  Circle,
  Clock,
  AlertTriangle,
  Briefcase,
  User,
  ChevronRight,
  ChevronLeft,
  CheckSquare,
  X,
  ShoppingCart,
  BookHeart,
  ListChecks,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, AreaChart, Area, Cell } from 'recharts';
import {
  addCrossAppGoalToFinance,
  logCrossAppExpenseToFinance,
  syncAllAppsToCalendar,
} from '../../core/crossAppSync';
import { loadSetting, saveSetting } from '../../core/db';
import { SHASHTI_AND_FESTIVALS_PACK } from './festivalArtwork';
import type { MicroAppProps, TabOrderPreferences } from '../../core/types';
import {
  applyItemOrder,
  DEFAULT_TASKS_TAB_ORDER,
  loadTabOrderPreferences,
  TAB_ORDER_EVENT,
} from '../../core/tabOrder';
import type { EncryptedVaultBlob } from '../../core/vaultCrypto';
import { getDeadlineBadge, loadTasksDB, saveTasksDB } from './store';
import type {
  CalendarReminder,
  LifeGoal,
  NotePage,
  NoteSection,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TasksDatabase,
  TaskWorkspace,
} from './types';
import { TaskModal } from './components/TaskModal';
import { PersonalVaultPanel } from './components/PersonalVaultPanel';
import { NotesPanel } from './components/NotesPanel';
import { FocusPanel } from './components/FocusPanel';
import { CalendarRemindersPanel } from './components/CalendarRemindersPanel';
import { GoalsPanel } from './components/GoalsPanel';
import { HomeShopPanel } from './components/HomeShopPanel';
import { LifestylePanel } from './components/LifestylePanel';
import { MouseWigglerCard } from './components/MouseWigglerCard';

type TasksTab =
  | 'dashboard'
  | 'tasks'
  | 'calendar'
  | 'checklists'
  | 'shopping'
  | 'lifestyle'
  | 'goals'
  | 'notes'
  | 'focus'
  | 'vault';
type TasksViewMode = 'kanban' | 'list' | 'deadlines';

const COLUMNS: Array<{ id: TaskStatus; title: string; accent: string }> = [
  { id: 'backlog', title: 'Backlog', accent: '#94A3B8' },
  { id: 'todo', title: 'To Do', accent: '#6366F1' },
  { id: 'in_progress', title: 'In Progress', accent: '#F59E0B' },
  { id: 'done', title: 'Done', accent: '#10B981' },
];

const PRIORITY_STYLE: Record<TaskPriority, { label: string; cls: string; order: number }> = {
  urgent: { label: 'Urgent', cls: 'bg-rose-500/20 text-rose-400', order: 0 },
  high: { label: 'High', cls: 'bg-amber-500/20 text-amber-300', order: 1 },
  medium: { label: 'Medium', cls: 'bg-indigo-500/20 text-indigo-300', order: 2 },
  low: { label: 'Low', cls: 'bg-white/8 text-slate-400', order: 3 },
};

export const TasksApp: React.FC<MicroAppProps> = ({
  profile,
  onDataMutated,
  syncVersion,
}) => {
  const [db, setDb] = useState<TasksDatabase | null>(null);
  const dbRef = useRef<TasksDatabase | null>(null);
  const persistChainRef = useRef<Promise<void>>(Promise.resolve());

  const [tab, setTab] = useState<TasksTab>('dashboard');
  const [tasksTabOrder, setTasksTabOrder] = useState<string[]>(DEFAULT_TASKS_TAB_ORDER);

  useEffect(() => {
    loadTabOrderPreferences().then((p) => setTasksTabOrder(p.tasksTabs));
    const onOrderChange = (e: Event) => {
      const detail = (e as CustomEvent<Required<TabOrderPreferences>>).detail;
      if (detail?.tasksTabs) setTasksTabOrder(detail.tasksTabs);
    };
    window.addEventListener(TAB_ORDER_EVENT, onOrderChange);
    return () => window.removeEventListener(TAB_ORDER_EVENT, onOrderChange);
  }, []);
  const [tasksView, setTasksView] = useState<TasksViewMode>('kanban');
  const [scope, setScope] = useState<'all' | TaskWorkspace>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [search, setSearch] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);

  // Quick-add bar state (collapsed by default for clean board room)
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDue, setQuickDue] = useState('');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('medium');

  // Task Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [modalDefaultStatus, setModalDefaultStatus] = useState<TaskStatus>('todo');

  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    let active = true;
    loadTasksDB(profile.id).then((loaded) => {
      if (!active) return;
      dbRef.current = loaded;
      setDb(loaded);
    });
    return () => {
      active = false;
    };
  }, [profile.id, syncVersion]);

  const handleSyncAcrossApps = useCallback(async () => {
    const rep = await syncAllAppsToCalendar(profile.id);
    const refreshed = await loadTasksDB(profile.id);
    dbRef.current = refreshed;
    setDb(refreshed);
    onDataMutated();
    showToast(
      `Synced ${rep.totalSynced} items (${rep.insuranceCount} insurance, ${rep.billsCount} bills, ${rep.sipsCount} SIPs, ${rep.loansCount} EMIs, ${rep.tripsCount + rep.eventsCount} trips/events)`
    );
  }, [profile.id, onDataMutated, showToast]);

  // Auto-sync cross-app reminders & seed Shashti + Festivals with Murugan/Festival artwork once per profile
  useEffect(() => {
    if (tab !== 'calendar') return;
    let active = true;
    (async () => {
      try {
        await syncAllAppsToCalendar(profile.id);
        let refreshed = await loadTasksDB(profile.id);
        const seedKey = `shashtiFestivalsSeeded_v1_${profile.id}`;
        const alreadySeeded = await loadSetting<boolean>(seedKey, false);
        if (!alreadySeeded) {
          const existingKeys = new Set(
            (refreshed.reminders || []).map((r) => `${r.title.trim().toLowerCase()}__${r.date}`)
          );
          const nowIso = new Date().toISOString();
          const toAdd: CalendarReminder[] = [];
          const nextImages: Record<string, string> = { ...(refreshed.calendarImages || {}) };
          SHASHTI_AND_FESTIVALS_PACK.forEach((item, idx) => {
            const key = `${item.title.toLowerCase()}__${item.date}`;
            if (!existingKeys.has(key)) {
              existingKeys.add(key);
              toAdd.push({
                id: `rem_shashti_init_${idx}`,
                title: item.title,
                date: item.date,
                time: item.time,
                repeat: item.repeat,
                category: 'festival',
                icon: 'festival',
                sourceType: 'festival',
                notes: item.notes,
                done: false,
                completedDates: [],
                createdAt: nowIso,
              });
            }
            if (!nextImages[item.date]) {
              nextImages[item.date] = item.artwork;
            }
          });
          refreshed = await saveTasksDB(profile.id, {
            ...refreshed,
            reminders: [...toAdd, ...(refreshed.reminders || [])],
            calendarImages: nextImages,
          });
          await saveSetting(seedKey, true);
          onDataMutated();
        }
        if (active) {
          dbRef.current = refreshed;
          setDb(refreshed);
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [tab, profile.id, onDataMutated]);

  const persistPatch = useCallback(
    async (updater: (current: TasksDatabase) => TasksDatabase) => {
      const current = dbRef.current;
      if (!current) return;
      const next = updater(current);
      dbRef.current = next;
      setDb(next);
      persistChainRef.current = persistChainRef.current
        .then(async () => {
          const saved = await saveTasksDB(profile.id, next);
          dbRef.current = saved;
          onDataMutated();
        })
        .catch(() => {});
      await persistChainRef.current;
    },
    [profile.id, onDataMutated]
  );

  const activeTasks = useMemo(() => {
    if (!db) return [];
    return db.tasks.filter((t) => !t.deletedAt);
  }, [db]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeTasks
      .filter((t) => {
        if (scope !== 'all' && t.workspace !== scope) return false;
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (q) {
          const hay = `${t.title} ${t.description || ''} ${t.tags.join(' ')} ${t.workspace}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const pa = PRIORITY_STYLE[a.priority].order;
        const pb = PRIORITY_STYLE[b.priority].order;
        if (pa !== pb) return pa - pb;
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [activeTasks, scope, priorityFilter, search]);

  const stats = useMemo(() => {
    const open = activeTasks.filter((t) => t.status !== 'done');
    const done = activeTasks.filter((t) => t.status === 'done');
    const inProgress = activeTasks.filter((t) => t.status === 'in_progress');
    const urgentOrOverdue = open.filter((t) => {
      const dl = getDeadlineBadge(t.dueDate);
      return dl.tone === 'overdue' || dl.tone === 'today';
    });
    return {
      open: open.length,
      done: done.length,
      inProgress: inProgress.length,
      urgentOrOverdue: urgentOrOverdue.length,
    };
  }, [activeTasks]);

  const handleSaveTask = async (item: TaskItem) => {
    await persistPatch((curr) => {
      const exists = curr.tasks.some((t) => t.id === item.id);
      const tasks = exists
        ? curr.tasks.map((t) => (t.id === item.id ? item : t))
        : [item, ...curr.tasks];
      return { ...curr, tasks };
    });
    showToast(editingTask ? 'Task updated' : 'Task created');
  };

  const handleDeleteTask = async (id: string) => {
    const now = new Date().toISOString();
    await persistPatch((curr) => ({
      ...curr,
      tasks: curr.tasks.map((t) => (t.id === id ? { ...t, deletedAt: now, updatedAt: now } : t)),
    }));
    showToast('Task deleted');
  };

  const handleMoveStatus = async (id: string, nextStatus: TaskStatus) => {
    const now = new Date().toISOString();
    await persistPatch((curr) => ({
      ...curr,
      tasks: curr.tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              status: nextStatus,
              completedAt: nextStatus === 'done' ? now : undefined,
              updatedAt: now,
            }
          : t
      ),
    }));
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    const now = new Date().toISOString();
    const item: TaskItem = {
      id: `tsk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      title: quickTitle.trim(),
      workspace: scope === 'work' ? 'work' : 'personal',
      status: 'todo',
      priority: quickPriority,
      dueDate: quickDue || undefined,
      tags: [],
      subtasks: [],
      recurring: 'none',
      createdAt: now,
      updatedAt: now,
    };
    await persistPatch((curr) => ({ ...curr, tasks: [item, ...curr.tasks] }));
    setQuickTitle('');
    setQuickDue('');
    showToast('Task added');
  };

  const handleSaveEncryptedVault = async (blob: EncryptedVaultBlob) => {
    await persistPatch((curr) => ({ ...curr, encryptedVault: blob }));
    showToast('Vault encrypted & saved');
  };

  const handleSaveNotes = async (noteSections: NoteSection[], notePages: NotePage[]) => {
    await persistPatch((curr) => ({ ...curr, noteSections, notePages }));
  };

  const handleSaveReminders = async (reminders: CalendarReminder[]) => {
    await persistPatch((curr) => ({ ...curr, reminders }));
  };

  const handleSaveCalendarImages = async (calendarImages: Record<string, string>) => {
    await persistPatch((curr) => ({ ...curr, calendarImages }));
    showToast('Calendar photo updated');
  };

  const handleSaveGoals = async (goals: LifeGoal[]) => {
    await persistPatch((curr) => ({ ...curr, goals }));
  };

  const handleSyncGoalCalendar = async (goal: LifeGoal | null, deletedId?: string) => {
    const targetId = goal ? goal.id : deletedId;
    if (!targetId) return;
    const remId = `rem_goal_${targetId}`;
    await persistPatch((curr) => {
      const existing = (curr.reminders || []).filter((r) => r.id !== remId);
      if (!goal || !goal.targetDate) {
        return { ...curr, reminders: existing };
      }
      const rem: CalendarReminder = {
        id: remId,
        title: `Goal Target: ${goal.title}`,
        date: goal.targetDate,
        repeat: 'none',
        category: 'personal',
        icon: 'goal',
        sourceType: 'goal',
        sourceId: goal.id,
        notes: `${goal.horizon === 'short' ? 'Short-Term' : 'Long-Term'} Goal · Progress ${goal.progressPct}%`,
        done: Boolean(goal.completed),
        createdAt: new Date().toISOString(),
      };
      return { ...curr, reminders: [rem, ...existing] };
    });
  };

  const handleCompleteFocusSession = async (minutes: number, taskId?: string, taskTitle?: string) => {
    const now = new Date();
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const entry = {
      id: `foc_${Date.now().toString(36)}`,
      date,
      completedAt: now.toISOString(),
      minutes,
      taskId,
      taskTitle,
    };
    await persistPatch((curr) => ({
      ...curr,
      focusSessions: [entry, ...(curr.focusSessions || [])].slice(0, 200),
    }));
    showToast(`Logged ${minutes}m focus session`);
  };

  const handleSaveTop3 = async (dailyTop3Ids: string[]) => {
    await persistPatch((curr) => ({ ...curr, dailyTop3Ids }));
  };

  const handleSaveScratchpad = async (scratchpad: string) => {
    await persistPatch((curr) => ({ ...curr, scratchpad }));
  };

  const handleConvertScratchToTask = async (title: string) => {
    const now = new Date().toISOString();
    const item: TaskItem = {
      id: `tsk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      title: title.trim(),
      workspace: 'personal',
      status: 'todo',
      priority: 'medium',
      tags: ['quick-capture'],
      subtasks: [],
      recurring: 'none',
      createdAt: now,
      updatedAt: now,
    };
    await persistPatch((curr) => ({ ...curr, tasks: [item, ...curr.tasks] }));
    showToast('Converted to task');
  };

  const handleSendScratchToNote = async (content: string) => {
    const now = new Date().toISOString();
    const safeHtml = content
      .split('\n')
      .map((line) => line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'))
      .join('<br/>');
    const firstLine = content.split('\n')[0]?.trim().slice(0, 60) || 'Quick Scratchpad Note';
    await persistPatch((curr) => {
      const sections: NoteSection[] =
        curr.noteSections && curr.noteSections.length > 0
          ? curr.noteSections
          : [
              { id: 'sec_personal', name: 'Personal', color: '#10B981' },
              { id: 'sec_work', name: 'Work', color: '#6366F1' },
              { id: 'sec_ideas', name: 'Ideas & Plans', color: '#F59E0B' },
            ];
      const newPage: NotePage = {
        id: `pg_${Date.now().toString(36)}`,
        sectionId: sections[0].id,
        title: firstLine,
        contentHtml: `<p>${safeHtml}</p>`,
        tags: ['scratchpad'],
        createdAt: now,
        updatedAt: now,
      };
      return {
        ...curr,
        noteSections: sections,
        notePages: [newPage, ...(curr.notePages || [])],
      };
    });
    showToast('Saved to Notes');
  };

  // Deadlines agenda buckets
  const deadlineGroups = useMemo(() => {
    const overdue: TaskItem[] = [];
    const today: TaskItem[] = [];
    const upcoming: TaskItem[] = [];
    const noDate: TaskItem[] = [];

    for (const t of filteredTasks) {
      if (t.status === 'done') continue;
      const dl = getDeadlineBadge(t.dueDate);
      if (dl.tone === 'overdue') overdue.push(t);
      else if (dl.tone === 'today') today.push(t);
      else if (dl.tone === 'soon' || dl.tone === 'future') upcoming.push(t);
      else noDate.push(t);
    }
    upcoming.sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
    return { overdue, today, upcoming, noDate };
  }, [filteredTasks]);

  if (!db) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-slate-400">
        Loading workspace...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Sub-navigation bar */}
      <div className="sticky top-0 z-20 bg-[#0B0D12]/90 backdrop-blur-md border-b border-white/6 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {applyItemOrder(
            [
              { id: 'dashboard' as TasksTab, label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 text-indigo-400" /> },
              { id: 'tasks' as TasksTab, label: 'Tasks', icon: <Kanban className="w-4 h-4 text-emerald-400" /> },
              { id: 'calendar' as TasksTab, label: 'Calendar & Reminders', icon: <CalendarDays className="w-4 h-4 text-cyan-400" /> },
              { id: 'checklists' as TasksTab, label: 'Checklists', icon: <ListChecks className="w-4 h-4 text-cyan-300" /> },
              { id: 'shopping' as TasksTab, label: 'Home & Shop', icon: <ShoppingCart className="w-4 h-4 text-emerald-400" /> },
              { id: 'lifestyle' as TasksTab, label: 'Media & Journal', icon: <BookHeart className="w-4 h-4 text-pink-400" /> },
              { id: 'goals' as TasksTab, label: 'Goals', icon: <Target className="w-4 h-4 text-amber-400" /> },
              { id: 'notes' as TasksTab, label: 'Notes', icon: <BookOpen className="w-4 h-4 text-indigo-400" /> },
              { id: 'focus' as TasksTab, label: 'Focus & Pomodoro', icon: <Flame className="w-4 h-4 text-amber-400" /> },
              { id: 'vault' as TasksTab, label: 'Personal Vault', icon: <ShieldCheck className="w-4 h-4 text-emerald-400" /> },
            ],
            tasksTabOrder
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition ${
                tab === t.id
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {tab === 'tasks' && (
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {/* Board / List / Agenda Switcher */}
            <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[#12151E] border border-white/8">
              {(
                [
                  { id: 'kanban', label: 'Board', icon: <Kanban className="w-3 h-3" /> },
                  { id: 'list', label: 'List', icon: <ListTodo className="w-3 h-3" /> },
                  { id: 'deadlines', label: 'Agenda', icon: <CalendarClock className="w-3 h-3" /> },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setTasksView(v.id)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                    tasksView === v.id
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {v.icon}
                  {v.label}
                </button>
              ))}
            </div>
            {/* Personal / Work Scope Filter */}
            <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[#12151E] border border-white/8">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'personal', label: 'Personal', icon: <User className="w-3 h-3" /> },
                  { id: 'work', label: 'Work', icon: <Briefcase className="w-3 h-3" /> },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setScope(s.id)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                    scope === s.id
                      ? 'bg-indigo-500/20 text-indigo-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {'icon' in s && s.icon}
                  {s.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setModalDefaultStatus('todo');
                setModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition shrink-0"
            >
              <Plus className="w-4 h-4" /> New Task
            </button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 pb-24 sm:pb-8 max-w-7xl w-full mx-auto space-y-5">
        {tab === 'dashboard' ? (
          <div className="space-y-5">
            {/* Life Desk KPI Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <button
                type="button"
                onClick={() => setTab('tasks')}
                className="text-left rounded-2xl bg-[#12151E] border border-indigo-500/25 p-4 hover:border-indigo-400/60 transition"
              >
                <div className="text-[10px] uppercase font-bold text-slate-400">Open Tasks</div>
                <div className="text-2xl font-mono-num font-extrabold text-white mt-1">{stats.open}</div>
                <div className="text-[10px] text-amber-300 mt-0.5">
                  {stats.inProgress} in progress · {stats.urgentOrOverdue} due/overdue
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTab('calendar')}
                className="text-left rounded-2xl bg-[#12151E] border border-cyan-500/25 p-4 hover:border-cyan-400/60 transition"
              >
                <div className="text-[10px] uppercase font-bold text-slate-400">Calendar Reminders</div>
                <div className="text-2xl font-mono-num font-extrabold text-cyan-300 mt-1">
                  {(db.reminders || []).filter((r) => !r.done).length}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">Includes synced trips & events</div>
              </button>
              <button
                type="button"
                onClick={() => setTab('focus')}
                className="text-left rounded-2xl bg-[#12151E] border border-amber-500/25 p-4 hover:border-amber-400/60 transition"
              >
                <div className="text-[10px] uppercase font-bold text-slate-400">Focus Logged</div>
                <div className="text-2xl font-mono-num font-extrabold text-amber-300 mt-1">
                  {(db.focusSessions || []).reduce((a, b) => a + b.minutes, 0)}m
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {(db.focusSessions || []).length} Pomodoro sessions
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTab('notes')}
                className="text-left rounded-2xl bg-[#12151E] border border-emerald-500/25 p-4 hover:border-emerald-400/60 transition"
              >
                <div className="text-[10px] uppercase font-bold text-slate-400">Notes & Vault</div>
                <div className="text-2xl font-mono-num font-extrabold text-emerald-300 mt-1">
                  {(db.notePages || []).length} notes
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  Vault: {db.encryptedVault ? 'AES-256 Encrypted ✓' : 'Not set up'}
                </div>
              </button>
            </div>

            {/* Actionable Panels: Priority Deadlines + Upcoming Calendar Reminders */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-6 rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Due Today & Overdue ({deadlineGroups.overdue.length + deadlineGroups.today.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTask(null);
                      setModalDefaultStatus('todo');
                      setModalOpen(true);
                    }}
                    className="text-[11px] font-semibold text-emerald-400 hover:underline"
                  >
                    + New Task
                  </button>
                </div>
                {deadlineGroups.overdue.length + deadlineGroups.today.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4">All clear for today! No overdue tasks.</p>
                ) : (
                  <div className="space-y-2">
                    {[...deadlineGroups.overdue, ...deadlineGroups.today].slice(0, 6).map((task) => {
                      const dl = getDeadlineBadge(task.dueDate);
                      return (
                        <div
                          key={task.id}
                          className="p-2.5 rounded-xl bg-[#0B0D12] border border-white/6 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={() => handleMoveStatus(task.id, 'done')}
                              className="text-slate-400 hover:text-emerald-400 shrink-0"
                            >
                              <Circle className="w-4 h-4" />
                            </button>
                            <span className="text-xs font-semibold text-white truncate">{task.title}</span>
                          </div>
                          <span
                            className={`text-[10px] font-mono-num font-bold px-2 py-0.5 rounded ${
                              dl.tone === 'overdue'
                                ? 'bg-rose-500/20 text-rose-400'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {dl.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="lg:col-span-6 rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Upcoming Reminders & Events
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab('calendar')}
                    className="text-[11px] font-semibold text-cyan-300 hover:underline"
                  >
                    Open Calendar →
                  </button>
                </div>
                {(db.reminders || []).filter((r) => !r.done).length === 0 ? (
                  <p className="text-xs text-slate-400 py-4">No upcoming reminders yet.</p>
                ) : (
                  <div className="space-y-2">
                    {(() => {
                      const imgs = db.calendarImages || {};
                      const activeRems = (db.reminders || [])
                        .filter((r) => !r.done)
                        .slice()
                        .sort((a, b) => a.date.localeCompare(b.date));
                      // Put the newest reminder that has a photo FIRST; rest follow in chronological order
                      const withPhoto = activeRems
                        .filter((r) => Boolean(imgs[r.date]))
                        .sort((a, b) => (b.createdAt || b.date).localeCompare(a.createdAt || a.date));
                      const featured = withPhoto[0] || null;
                      const ordered = featured
                        ? [featured, ...activeRems.filter((r) => r.id !== featured.id)]
                        : activeRems;
                      return ordered.slice(0, 6).map((r) => {
                        const photo = imgs[r.date];
                        const isFeatured = featured && r.id === featured.id;
                        return (
                          <div
                            key={r.id}
                            className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 ${
                              isFeatured
                                ? 'bg-gradient-to-r from-cyan-500/12 to-[#0B0D12] border-cyan-500/35'
                                : 'bg-[#0B0D12] border-white/6'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {photo && (
                                <img
                                  src={photo}
                                  alt={r.title}
                                  className={`${
                                    isFeatured ? 'w-11 h-11' : 'w-8 h-8'
                                  } rounded-lg object-cover border border-white/15 shrink-0`}
                                />
                              )}
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white truncate">{r.title}</div>
                                {r.notes && <div className="text-[10px] text-slate-400 truncate">{r.notes}</div>}
                              </div>
                            </div>
                            <span className="text-[10px] font-mono-num text-cyan-300 shrink-0">
                              {r.date} {r.time ? `· ${r.time}` : ''}
                            </span>
                          </div>
                        );
                      });
                    })()}
                  </div>
                )}
              </div>
            </div>

            {/* Mouse Wiggler & Keep Awake Utility */}
            <MouseWigglerCard />

            {/* Life Desk Analytics Graphs */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-6 rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Tasks Pipeline Breakdown
                </h3>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={COLUMNS.map((c) => ({
                        name: c.title,
                        count: activeTasks.filter((t) => t.status === c.id).length,
                        color: c.accent,
                      }))}
                    >
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={28} />
                      <Tooltip />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                        {COLUMNS.map((c) => (
                          <Cell key={c.id} fill={c.accent} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-6 rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Focus Minutes (Last 7 Days)
                </h3>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={Array.from({ length: 7 }, (_, i) => {
                        const d = new Date();
                        d.setDate(d.getDate() - (6 - i));
                        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
                          d.getDate()
                        ).padStart(2, '0')}`;
                        const mins = (db.focusSessions || [])
                          .filter((s) => s.date === key)
                          .reduce((a, b) => a + b.minutes, 0);
                        return {
                          day: d.toLocaleDateString('en-IN', { weekday: 'short' }),
                          minutes: mins,
                        };
                      })}
                    >
                      <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={32} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="minutes"
                        stroke="#F59E0B"
                        fill="#F59E0B"
                        fillOpacity={0.2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        ) : tab === 'goals' ? (
          <GoalsPanel
            goals={db.goals || []}
            onSaveGoals={handleSaveGoals}
            onSyncGoalCalendar={handleSyncGoalCalendar}
          />
        ) : tab === 'vault' ? (
          <PersonalVaultPanel
            encryptedVault={db.encryptedVault}
            onSaveEncryptedVault={handleSaveEncryptedVault}
          />
        ) : tab === 'calendar' ? (
          <CalendarRemindersPanel
            reminders={db.reminders || []}
            calendarImages={db.calendarImages || {}}
            tasks={activeTasks}
            onSaveReminders={handleSaveReminders}
            onSaveCalendarImages={handleSaveCalendarImages}
            onMarkTaskDone={(id) => handleMoveStatus(id, 'done')}
            onSyncAcrossApps={handleSyncAcrossApps}
          />
        ) : tab === 'notes' ? (
          <NotesPanel
            sections={db.noteSections || []}
            pages={db.notePages || []}
            onSaveNotes={handleSaveNotes}
          />
        ) : tab === 'focus' ? (
          <FocusPanel
            tasks={activeTasks}
            focusSessions={db.focusSessions || []}
            dailyTop3Ids={db.dailyTop3Ids || []}
            scratchpad={db.scratchpad || ''}
            onCompleteSession={handleCompleteFocusSession}
            onSaveTop3={handleSaveTop3}
            onSaveScratchpad={handleSaveScratchpad}
            onMarkTaskDone={(id) => handleMoveStatus(id, 'done')}
            onConvertScratchToTask={handleConvertScratchToTask}
            onSendScratchToNote={handleSendScratchToNote}
          />
        ) : tab === 'tasks' ? (
          <>
            {/* Compact KPI Strip + Search / Priority Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-3 py-1.5 rounded-xl bg-[#12151E] border border-white/8 text-slate-300 font-mono-num">
                  Open: <strong className="text-white">{stats.open}</strong>
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-[#12151E] border border-amber-500/25 text-amber-300 font-mono-num">
                  In Progress: <strong>{stats.inProgress}</strong>
                </span>
                {stats.urgentOrOverdue > 0 && (
                  <span className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 font-mono-num flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Due / Overdue: <strong>{stats.urgentOrOverdue}</strong>
                  </span>
                )}
                <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-mono-num">
                  Done: <strong>{stats.done}</strong>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search tasks or tags..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-8 pr-7 py-1.5 rounded-xl bg-[#12151E] border border-white/8 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none w-44"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
                  className="px-2.5 py-1.5 rounded-xl bg-[#12151E] border border-white/8 text-xs text-slate-200 focus:outline-none"
                >
                  <option value="all" className="bg-[#12151E]">All Priorities</option>
                  <option value="urgent" className="bg-[#12151E]">Urgent</option>
                  <option value="high" className="bg-[#12151E]">High</option>
                  <option value="medium" className="bg-[#12151E]">Medium</option>
                  <option value="low" className="bg-[#12151E]">Low</option>
                </select>
              </div>
            </div>

            {/* Collapsible Quick-Add Bar */}
            <div>
              {!quickAddOpen ? (
                <button
                  type="button"
                  onClick={() => setQuickAddOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#12151E] border border-white/8 hover:border-emerald-500/40 text-xs font-semibold text-slate-300 transition"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" /> Quick Add Task
                </button>
              ) : (
                <form
                  onSubmit={handleQuickAdd}
                  className="rounded-2xl bg-[#12151E] border border-white/8 p-2.5 flex flex-wrap items-center gap-2"
                >
                  <input
                    type="text"
                    autoFocus
                    placeholder={`Quick add ${scope === 'work' ? 'Work' : 'Personal'} task and press Enter...`}
                    value={quickTitle}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/8 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
                  />
                  <input
                    type="date"
                    value={quickDue}
                    onChange={(e) => setQuickDue(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/8 text-xs font-mono-num text-slate-200 focus:outline-none"
                  />
                  <select
                    value={quickPriority}
                    onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
                    className="px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/8 text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="urgent" className="bg-[#12151E]">Urgent</option>
                    <option value="high" className="bg-[#12151E]">High</option>
                    <option value="medium" className="bg-[#12151E]">Medium</option>
                    <option value="low" className="bg-[#12151E]">Low</option>
                  </select>
                  <button
                    type="submit"
                    disabled={!quickTitle.trim()}
                    className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-55 text-slate-950 font-semibold text-xs transition"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickAddOpen(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                    title="Collapse Quick Add"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>

            {/* ================= VIEW 1: KANBAN BOARD ================= */}
            {tasksView === 'kanban' && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
                {COLUMNS.map((col, colIdx) => {
                  const colTasks = filteredTasks.filter((t) => t.status === col.id);
                  const isOver = dragOverCol === col.id;
                  return (
                    <div
                      key={col.id}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverCol(col.id);
                      }}
                      onDragLeave={() => setDragOverCol((prev) => (prev === col.id ? null : prev))}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverCol(null);
                        if (draggingId) {
                          handleMoveStatus(draggingId, col.id);
                          setDraggingId(null);
                        }
                      }}
                      className={`rounded-2xl bg-[#12151E] border p-3.5 space-y-3 min-h-[260px] transition ${
                        isOver ? 'border-emerald-500/60 ring-2 ring-emerald-500/20' : 'border-white/8'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/6">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: col.accent }}
                          />
                          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                            {col.title}
                          </h3>
                          <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded-full bg-white/5 text-slate-400">
                            {colTasks.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTask(null);
                            setModalDefaultStatus(col.id);
                            setModalOpen(true);
                          }}
                          title={`Add task to ${col.title}`}
                          className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-emerald-400"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {colTasks.length === 0 ? (
                          <p className="text-[11px] text-slate-500 text-center py-6">
                            Drop task here or click +
                          </p>
                        ) : (
                          colTasks.map((task) => {
                            const dl = getDeadlineBadge(task.dueDate);
                            const doneSubs = task.subtasks.filter((s) => s.done).length;
                            const pri = PRIORITY_STYLE[task.priority];
                            return (
                              <div
                                key={task.id}
                                draggable
                                onDragStart={() => setDraggingId(task.id)}
                                onDragEnd={() => {
                                  setDraggingId(null);
                                  setDragOverCol(null);
                                }}
                                onClick={() => {
                                  setEditingTask(task);
                                  setModalOpen(true);
                                }}
                                className="p-3 rounded-xl bg-[#0B0D12] border border-white/6 hover:border-emerald-500/40 cursor-pointer space-y-2 transition group"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <span
                                    className={`text-xs font-semibold leading-snug ${
                                      task.status === 'done'
                                        ? 'line-through text-slate-500'
                                        : 'text-slate-100'
                                    }`}
                                  >
                                    {task.title}
                                  </span>
                                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${pri.cls}`}>
                                    {pri.label}
                                  </span>
                                </div>

                                {task.description && (
                                  <p className="text-[11px] text-slate-400 line-clamp-2">
                                    {task.description}
                                  </p>
                                )}

                                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                  <span
                                    className={`px-1.5 py-0.5 rounded font-semibold ${
                                      task.workspace === 'work'
                                        ? 'bg-indigo-500/15 text-indigo-300'
                                        : 'bg-emerald-500/15 text-emerald-400'
                                    }`}
                                  >
                                    {task.workspace === 'work' ? 'Work' : 'Personal'}
                                  </span>

                                  {dl.tone !== 'none' && (
                                    <span
                                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-mono-num font-semibold ${
                                        dl.tone === 'overdue'
                                          ? 'bg-rose-500/20 text-rose-400'
                                          : dl.tone === 'today'
                                          ? 'bg-amber-500/20 text-amber-300'
                                          : 'bg-white/5 text-slate-400'
                                      }`}
                                    >
                                      <Clock className="w-2.5 h-2.5" /> {dl.label}
                                    </span>
                                  )}

                                  {task.subtasks.length > 0 && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/5 text-slate-400 font-mono-num">
                                      <CheckSquare className="w-2.5 h-2.5" /> {doneSubs}/{task.subtasks.length}
                                    </span>
                                  )}
                                </div>

                                {/* 1-Click Stage Arrows */}
                                <div
                                  className="flex items-center justify-between pt-1.5 border-t border-white/5 opacity-70 group-hover:opacity-100"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {colIdx > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => handleMoveStatus(task.id, COLUMNS[colIdx - 1].id)}
                                      className="text-[10px] text-slate-400 hover:text-white flex items-center gap-0.5"
                                    >
                                      <ChevronLeft className="w-3 h-3" /> {COLUMNS[colIdx - 1].title}
                                    </button>
                                  ) : (
                                    <span />
                                  )}
                                  {colIdx < COLUMNS.length - 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleMoveStatus(task.id, COLUMNS[colIdx + 1].id)}
                                      className="text-[10px] text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-0.5"
                                    >
                                      {COLUMNS[colIdx + 1].title} <ChevronRight className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ================= VIEW 2: TO-DO LIST ================= */}
            {tasksView === 'list' && (
              <div className="rounded-2xl bg-[#12151E] border border-white/8 divide-y divide-white/6 overflow-hidden">
                {filteredTasks.length === 0 ? (
                  <p className="text-xs text-slate-500 py-10 text-center">
                    No tasks match your filter. Add one above!
                  </p>
                ) : (
                  filteredTasks.map((task) => {
                    const dl = getDeadlineBadge(task.dueDate);
                    const pri = PRIORITY_STYLE[task.priority];
                    const isDone = task.status === 'done';
                    return (
                      <div
                        key={task.id}
                        className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-white/[0.02] transition"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => handleMoveStatus(task.id, isDone ? 'todo' : 'done')}
                            className="text-slate-400 hover:text-emerald-400 shrink-0"
                          >
                            {isDone ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            ) : (
                              <Circle className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTask(task);
                              setModalOpen(true);
                            }}
                            className="text-left min-w-0 flex-1"
                          >
                            <div
                              className={`text-xs font-semibold truncate ${
                                isDone ? 'line-through text-slate-500' : 'text-white'
                              }`}
                            >
                              {task.title}
                            </div>
                            {task.description && (
                              <div className="text-[11px] text-slate-400 truncate">{task.description}</div>
                            )}
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0 text-[10px]">
                          <span
                            className={`px-2 py-0.5 rounded font-semibold ${
                              task.workspace === 'work'
                                ? 'bg-indigo-500/15 text-indigo-300'
                                : 'bg-emerald-500/15 text-emerald-400'
                            }`}
                          >
                            {task.workspace === 'work' ? 'Work' : 'Personal'}
                          </span>
                          <span className={`px-2 py-0.5 rounded font-bold ${pri.cls}`}>{pri.label}</span>
                          {dl.tone !== 'none' && (
                            <span
                              className={`px-2 py-0.5 rounded font-mono-num font-semibold ${
                                dl.tone === 'overdue'
                                  ? 'bg-rose-500/20 text-rose-400'
                                  : dl.tone === 'today'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-white/5 text-slate-300'
                              }`}
                            >
                              {dl.label}
                            </span>
                          )}
                          <select
                            value={task.status}
                            onChange={(e) => handleMoveStatus(task.id, e.target.value as TaskStatus)}
                            className="px-2 py-1 rounded-lg bg-[#0B0D12] border border-white/10 text-[11px] text-slate-200 focus:outline-none"
                          >
                            {COLUMNS.map((c) => (
                              <option key={c.id} value={c.id} className="bg-[#12151E]">
                                {c.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* ================= VIEW 3: DEADLINES AGENDA ================= */}
            {tasksView === 'deadlines' && (
              <div className="space-y-4">
                {(
                  [
                    { key: 'overdue', title: 'Overdue', items: deadlineGroups.overdue, tone: 'text-rose-400 border-rose-500/30' },
                    { key: 'today', title: 'Due Today', items: deadlineGroups.today, tone: 'text-amber-300 border-amber-500/30' },
                    { key: 'upcoming', title: 'Upcoming Deadlines', items: deadlineGroups.upcoming, tone: 'text-indigo-300 border-indigo-500/25' },
                    { key: 'nodate', title: 'No Deadline Set', items: deadlineGroups.noDate, tone: 'text-slate-400 border-white/8' },
                  ] as const
                ).map((grp) => (
                  <div key={grp.key} className={`rounded-2xl bg-[#12151E] border ${grp.tone.split(' ')[1]} p-4 space-y-2.5`}>
                    <div className="flex items-center justify-between">
                      <h3 className={`text-xs font-bold uppercase tracking-wider ${grp.tone.split(' ')[0]}`}>
                        {grp.title} ({grp.items.length})
                      </h3>
                    </div>
                    {grp.items.length === 0 ? (
                      <p className="text-[11px] text-slate-500">All clear here.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {grp.items.map((task) => {
                          const dl = getDeadlineBadge(task.dueDate);
                          return (
                            <div
                              key={task.id}
                              className="p-3 rounded-xl bg-[#0B0D12] border border-white/6 flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <button
                                  type="button"
                                  onClick={() => handleMoveStatus(task.id, 'done')}
                                  className="text-slate-400 hover:text-emerald-400 shrink-0"
                                >
                                  <Circle className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingTask(task);
                                    setModalOpen(true);
                                  }}
                                  className="text-left min-w-0"
                                >
                                  <div className="text-xs font-semibold text-white truncate">{task.title}</div>
                                  <div className="text-[10px] text-slate-500">
                                    {task.workspace === 'work' ? 'Work' : 'Personal'} · {task.dueDate || 'No date'}
                                    {task.dueTime ? ` at ${task.dueTime}` : ''}
                                  </div>
                                </button>
                              </div>
                              {dl.tone !== 'none' && (
                                <span className="text-[10px] font-mono-num font-semibold text-slate-300 shrink-0">
                                  {dl.label}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        ) : null}

        {(tab === 'shopping' || tab === 'checklists') && (
          <HomeShopPanel
            initialSubTab={tab === 'checklists' ? 'checklists' : 'grocery'}
            groceryItems={db.groceryItems || []}
            wishlistItems={db.wishlistItems || []}
            wishlistMembers={db.wishlistMembers || []}
            recipes={db.recipes || []}
            reusableChecklists={db.reusableChecklists || []}
            onSaveGrocery={(groceryItems) => persistPatch((curr) => ({ ...curr, groceryItems }))}
            onSaveWishlist={(wishlistItems) => persistPatch((curr) => ({ ...curr, wishlistItems }))}
            onSaveWishlistMembers={(wishlistMembers) =>
              persistPatch((curr) => ({ ...curr, wishlistMembers }))
            }
            onSaveRecipes={(recipes) => persistPatch((curr) => ({ ...curr, recipes }))}
            onSaveChecklists={(reusableChecklists) =>
              persistPatch((curr) => ({ ...curr, reusableChecklists }))
            }
            onLogExpenseToFinance={async (payload) => {
              await logCrossAppExpenseToFinance(profile.id, payload);
              onDataMutated();
            }}
            onCreateFinanceGoal={async (payload) => {
              await addCrossAppGoalToFinance(profile.id, payload);
              onDataMutated();
            }}
            onNotify={showToast}
          />
        )}

        {tab === 'lifestyle' && (
          <LifestylePanel
            journalEntries={db.journalEntries || []}
            watchlist={db.watchlist || []}
            onSaveJournal={(journalEntries) => persistPatch((curr) => ({ ...curr, journalEntries }))}
            onSaveWatchlist={(watchlist) => persistPatch((curr) => ({ ...curr, watchlist }))}
            onCreateTaskFromJournal={(title, dueDate) => {
              const now = new Date().toISOString();
              const item: TaskItem = {
                id: `tsk_${Date.now().toString(36)}`,
                title,
                workspace: 'personal',
                status: 'todo',
                priority: 'high',
                dueDate,
                tags: ['journal'],
                subtasks: [],
                recurring: 'none',
                createdAt: now,
                updatedAt: now,
              };
              persistPatch((curr) => ({ ...curr, tasks: [item, ...curr.tasks] }));
            }}
            onNotify={showToast}
          />
        )}
      </div>

      {/* Add / Edit Task Modal */}
      <TaskModal
        isOpen={modalOpen}
        editing={editingTask}
        defaultStatus={modalDefaultStatus}
        defaultWorkspace={scope === 'work' ? 'work' : 'personal'}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />

      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-emerald-500 text-slate-950 font-semibold text-xs shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
