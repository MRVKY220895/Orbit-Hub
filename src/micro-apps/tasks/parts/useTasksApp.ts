import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { syncAllAppsToCalendar } from '../../../core/crossAppSync';
import { loadSetting, saveSetting } from '../../../core/db';
import { SHASHTI_AND_FESTIVALS_PACK } from '../festivalArtwork';
import type { MicroAppProps, TabOrderPreferences } from '../../../core/types';
import { DEFAULT_TASKS_TAB_ORDER, loadTabOrderPreferences, TAB_ORDER_EVENT } from '../../../core/tabOrder';
import type { EncryptedVaultBlob } from '../../../core/vaultCrypto';
import { getDeadlineBadge, loadTasksDB, saveTasksDB } from '../store';
import type { CalendarReminder, LifeGoal, NotePage, NoteSection, TaskItem, TaskPriority, TaskStatus, TasksDatabase, TaskWorkspace } from '../types';
import { PRIORITY_STYLE, TasksTab, TasksViewMode } from './tasksMeta';

export function useTasksApp({ profile, onDataMutated, syncVersion }: MicroAppProps) {
  const [db, setDb] = useState<TasksDatabase | null>(null);
  const dbRef = useRef<TasksDatabase | null>(null);
  const persistChainRef = useRef<Promise<void>>(Promise.resolve());

  const [tab, setTab] = useState<TasksTab>(() => {
    try {
      const requested = sessionStorage.getItem('orbit_tasks_initial_tab');
      if (requested) {
        sessionStorage.removeItem('orbit_tasks_initial_tab');
        if (DEFAULT_TASKS_TAB_ORDER.includes(requested)) {
          return requested as TasksTab;
        }
      }
    } catch {
      // ignore storage errors
    }
    return 'dashboard';
  });
  const [tasksTabOrder, setTasksTabOrder] = useState<string[]>(DEFAULT_TASKS_TAB_ORDER);
  const [hiddenTasksTabs, setHiddenTasksTabs] = useState<string[]>([]);

  useEffect(() => {
    const ensureVisible = (order: string[], hidden: string[]) => {
      const visible = order.filter((id) => !hidden.includes(id));
      const fallback = (visible[0] || order[0] || 'dashboard') as TasksTab;
      setTab((cur) => (hidden.includes(cur) ? fallback : cur));
    };
    loadTabOrderPreferences().then((p) => {
      setTasksTabOrder(p.tasksTabs);
      setHiddenTasksTabs(p.hiddenTasksTabs);
      ensureVisible(p.tasksTabs, p.hiddenTasksTabs);
    });
    const onOrderChange = (e: Event) => {
      const detail = (e as CustomEvent<Required<TabOrderPreferences>>).detail;
      if (detail?.tasksTabs) setTasksTabOrder(detail.tasksTabs);
      if (detail?.hiddenTasksTabs) setHiddenTasksTabs(detail.hiddenTasksTabs);
      if (detail?.tasksTabs && detail?.hiddenTasksTabs) {
        ensureVisible(detail.tasksTabs, detail.hiddenTasksTabs);
      }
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
  return {
    activeTasks,
    db,
    deadlineGroups,
    dragOverCol,
    draggingId,
    editingTask,
    filteredTasks,
    handleCompleteFocusSession,
    handleConvertScratchToTask,
    handleDeleteTask,
    handleMoveStatus,
    handleQuickAdd,
    handleSaveCalendarImages,
    handleSaveEncryptedVault,
    handleSaveGoals,
    handleSaveNotes,
    handleSaveReminders,
    handleSaveScratchpad,
    handleSaveTask,
    handleSaveTop3,
    handleSendScratchToNote,
    handleSyncAcrossApps,
    handleSyncGoalCalendar,
    modalDefaultStatus,
    modalOpen,
    onDataMutated,
    persistPatch,
    priorityFilter,
    profile,
    quickAddOpen,
    quickDue,
    quickPriority,
    quickTitle,
    scope,
    search,
    setDragOverCol,
    setDraggingId,
    setEditingTask,
    setModalDefaultStatus,
    setModalOpen,
    setPriorityFilter,
    setQuickAddOpen,
    setQuickDue,
    setQuickPriority,
    setQuickTitle,
    setScope,
    setSearch,
    setTab,
    setTasksView,
    showToast,
    stats,
    tab,
    tasksTabOrder,
    hiddenTasksTabs,
    tasksView,
    toast,
  };
}

export type TasksAppController = ReturnType<typeof useTasksApp>;
