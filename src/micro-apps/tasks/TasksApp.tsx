import React from 'react';
import { MobileTabDropdown } from '../../shell/MobileTabDropdown';
import { Kanban, LayoutDashboard, ListTodo, CalendarClock, CalendarDays, ShieldCheck, BookOpen, Flame, Target, Plus, Search, CheckCircle2, Circle, Clock, AlertTriangle, Briefcase, User, ChevronRight, ChevronLeft, CheckSquare, X, ShoppingCart, BookHeart, ListChecks } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, AreaChart, Area, Cell } from 'recharts';
import { addCrossAppGoalToFinance, logCrossAppExpenseToFinance } from '../../core/crossAppSync';
import type { MicroAppProps } from '../../core/types';
import { applyItemOrder, filterVisibleItems } from '../../core/tabOrder';
import { getDeadlineBadge } from './store';
import type { TaskItem, TaskPriority, TaskStatus } from './types';
import { TaskModal } from './components/TaskModal';
import { PersonalVaultPanel } from './components/PersonalVaultPanel';
import { NotesPanel } from './components/NotesPanel';
import { FocusPanel } from './components/FocusPanel';
import { CalendarRemindersPanel } from './components/CalendarRemindersPanel';
import { GoalsPanel } from './components/GoalsPanel';
import { HomeShopPanel } from './components/HomeShopPanel';
import { LifestylePanel } from './components/LifestylePanel';
import { MouseWigglerCard } from './components/MouseWigglerCard';
import { useTasksApp } from './parts/useTasksApp';
import { COLUMNS, PRIORITY_STYLE, type TasksTab } from './parts/tasksMeta';

export const TasksApp: React.FC<MicroAppProps> = (props) => {
  const ctx = useTasksApp(props);
  const { activeTasks, db, deadlineGroups, dragOverCol, draggingId, editingTask, filteredTasks, handleCompleteFocusSession, handleConvertScratchToTask, handleDeleteTask, handleMoveStatus, handleQuickAdd, handleSaveCalendarImages, handleSaveEncryptedVault, handleSaveGoals, handleSaveNotes, handleSaveReminders, handleSaveScratchpad, handleSaveTask, handleSaveTop3, handleSendScratchToNote, handleSyncAcrossApps, handleSyncGoalCalendar, hiddenTasksTabs, modalDefaultStatus, modalOpen, onDataMutated, persistPatch, priorityFilter, profile, quickAddOpen, quickDue, quickPriority, quickTitle, scope, search, setDragOverCol, setDraggingId, setEditingTask, setModalDefaultStatus, setModalOpen, setPriorityFilter, setQuickAddOpen, setQuickDue, setQuickPriority, setQuickTitle, setScope, setSearch, setTab, setTasksView, showToast, stats, tab, tasksTabOrder, tasksView, toast } = ctx;
  if (!db) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-slate-400">
        Loading workspace...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Sub-navigation bar: compact dropdown on mobile, horizontal strip on desktop */}
      <div className="sticky top-0 z-20 bg-orbit-bg/90 backdrop-blur-md border-b border-white/6 px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
        <MobileTabDropdown
          ariaLabel="Life Desk tabs"
          className="w-full"
          activeId={tab}
          onSelect={(id) => setTab(id as TasksTab)}
          options={filterVisibleItems(
            applyItemOrder(
              [
                { id: 'dashboard' as TasksTab, label: 'Dashboard', shortLabel: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 text-indigo-400" /> },
                { id: 'tasks' as TasksTab, label: 'Tasks', shortLabel: 'Tasks', icon: <Kanban className="w-4 h-4 text-emerald-400" /> },
                { id: 'calendar' as TasksTab, label: 'Calendar & Reminders', shortLabel: 'Calendar & Reminders', icon: <CalendarDays className="w-4 h-4 text-cyan-400" /> },
                { id: 'checklists' as TasksTab, label: 'Checklists', shortLabel: 'Checklists', icon: <ListChecks className="w-4 h-4 text-cyan-300" /> },
                { id: 'shopping' as TasksTab, label: 'Home & Shop', shortLabel: 'Home & Shop', icon: <ShoppingCart className="w-4 h-4 text-emerald-400" /> },
                { id: 'lifestyle' as TasksTab, label: 'Media & Journal', shortLabel: 'Media & Journal', icon: <BookHeart className="w-4 h-4 text-pink-400" /> },
                { id: 'goals' as TasksTab, label: 'Life Goals', shortLabel: 'Life Goals', icon: <Target className="w-4 h-4 text-amber-400" /> },
                { id: 'notes' as TasksTab, label: 'Notes', shortLabel: 'Notes', icon: <BookOpen className="w-4 h-4 text-indigo-400" /> },
                { id: 'focus' as TasksTab, label: 'Focus & Pomodoro', shortLabel: 'Focus & Pomodoro', icon: <Flame className="w-4 h-4 text-amber-400" /> },
                { id: 'vault' as TasksTab, label: 'Personal Vault', shortLabel: 'Personal Vault', icon: <ShieldCheck className="w-4 h-4 text-emerald-400" /> },
              ],
              tasksTabOrder
            ),
            hiddenTasksTabs
          )}
        />
        <div className="hidden sm:flex sm:flex-wrap items-center gap-1 min-w-0">
          {filterVisibleItems(
            applyItemOrder(
              [
                { id: 'dashboard' as TasksTab, label: 'Dashboard', short: 'Home', icon: <LayoutDashboard className="w-4 h-4 text-indigo-400" /> },
                { id: 'tasks' as TasksTab, label: 'Tasks', short: 'Tasks', icon: <Kanban className="w-4 h-4 text-emerald-400" /> },
                { id: 'calendar' as TasksTab, label: 'Calendar & Reminders', short: 'Calendar', icon: <CalendarDays className="w-4 h-4 text-cyan-400" /> },
                { id: 'checklists' as TasksTab, label: 'Checklists', short: 'Lists', icon: <ListChecks className="w-4 h-4 text-cyan-300" /> },
                { id: 'shopping' as TasksTab, label: 'Home & Shop', short: 'Shop', icon: <ShoppingCart className="w-4 h-4 text-emerald-400" /> },
                { id: 'lifestyle' as TasksTab, label: 'Media & Journal', short: 'Media', icon: <BookHeart className="w-4 h-4 text-pink-400" /> },
                { id: 'goals' as TasksTab, label: 'Life Goals', short: 'Goals', icon: <Target className="w-4 h-4 text-amber-400" /> },
                { id: 'notes' as TasksTab, label: 'Notes', short: 'Notes', icon: <BookOpen className="w-4 h-4 text-indigo-400" /> },
                { id: 'focus' as TasksTab, label: 'Focus & Pomodoro', short: 'Focus', icon: <Flame className="w-4 h-4 text-amber-400" /> },
                { id: 'vault' as TasksTab, label: 'Personal Vault', short: 'Vault', icon: <ShieldCheck className="w-4 h-4 text-emerald-400" /> },
              ],
              tasksTabOrder
            ),
            hiddenTasksTabs
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`orbit-tap flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-1.5 px-1 sm:px-2.5 py-1 sm:py-1.5 rounded-xl text-[10px] sm:text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] sm:min-h-0 min-w-0 ${
                tab === t.id
                  ? 'orbit-accent-pill bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              {t.icon}
              <span className="sm:hidden">{t.short}</span>
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </div>

        {tab === 'tasks' && (
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {/* Board / List / Agenda Switcher */}
            <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-orbit-card border border-white/8">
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
            <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-orbit-card border border-white/8">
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
      <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 sm:py-5 pb-28 sm:pb-8 max-w-7xl w-full mx-auto space-y-4 sm:space-y-5">
        {tab === 'dashboard' ? (
          <div className="space-y-5">
            {/* Life Desk KPI Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <button
                type="button"
                onClick={() => setTab('tasks')}
                className="text-left rounded-2xl bg-orbit-card border border-indigo-500/25 p-4 hover:border-indigo-400/60 transition"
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
                className="text-left rounded-2xl bg-orbit-card border border-cyan-500/25 p-4 hover:border-cyan-400/60 transition"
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
                className="text-left rounded-2xl bg-orbit-card border border-amber-500/25 p-4 hover:border-amber-400/60 transition"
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
                className="text-left rounded-2xl bg-orbit-card border border-emerald-500/25 p-4 hover:border-emerald-400/60 transition"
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
              <div className="lg:col-span-6 rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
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
                          className="p-2.5 rounded-xl bg-orbit-bg border border-white/6 flex items-center justify-between gap-2"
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

              <div className="lg:col-span-6 rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Upcoming Reminders & Events
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab('calendar')}
                    className="text-[11px] font-semibold text-cyan-300 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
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
                                ? 'bg-gradient-to-r from-cyan-500/12 to-orbit-bg border-cyan-500/35'
                                : 'bg-orbit-bg border-white/6'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {photo && (
                                <img loading="lazy" decoding="async"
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

            {/* Mouse Wiggler & Keep Awake Utility (hidden on small phones where OS cursor nudge N/A) */}
            <div className="hidden sm:block">
              <MouseWigglerCard />
            </div>

            {/* Life Desk Analytics Graphs */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-6 rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2">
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

              <div className="lg:col-span-6 rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2">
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
            profileId={profile.id}
            goals={db.goals || []}
            visionItems={db.visionItems || []}
            visionConfig={db.visionBoardConfig}
            onSaveGoals={handleSaveGoals}
            onSaveVisionItems={(visionItems) => persistPatch((curr) => ({ ...curr, visionItems }))}
            onSaveVisionConfig={(visionBoardConfig) =>
              persistPatch((curr) => ({ ...curr, visionBoardConfig }))
            }
            onSyncGoalCalendar={handleSyncGoalCalendar}
          />
        ) : tab === 'vault' ? (
          <PersonalVaultPanel
            encryptedVault={db.encryptedVault}
            onSaveEncryptedVault={handleSaveEncryptedVault}
          />
        ) : tab === 'calendar' ? (
          <CalendarRemindersPanel
            profileId={profile.id}
            reminders={db.reminders || []}
            externalCalendars={db.externalCalendars || []}
            externalEventsCache={db.externalEventsCache || []}
            calendarImages={db.calendarImages || {}}
            tasks={activeTasks}
            onSaveReminders={handleSaveReminders}
            onSaveExternalCalendars={(feeds, events) => {
              persistPatch((prev) => ({
                ...prev,
                externalCalendars: feeds,
                externalEventsCache: events,
              }));
              showToast('External calendars updated.');
            }}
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
                <span className="px-3 py-1.5 rounded-xl bg-orbit-card border border-white/8 text-slate-300 font-mono-num">
                  Open: <strong className="text-white">{stats.open}</strong>
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-orbit-card border border-amber-500/25 text-amber-300 font-mono-num">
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
                    className="pl-8 pr-7 py-1.5 rounded-xl bg-orbit-card border border-white/8 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none w-44"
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
                  className="px-2.5 py-1.5 rounded-xl bg-orbit-card border border-white/8 text-xs text-slate-200 focus:outline-none"
                >
                  <option value="all" className="bg-orbit-card">All Priorities</option>
                  <option value="urgent" className="bg-orbit-card">Urgent</option>
                  <option value="high" className="bg-orbit-card">High</option>
                  <option value="medium" className="bg-orbit-card">Medium</option>
                  <option value="low" className="bg-orbit-card">Low</option>
                </select>
              </div>
            </div>

            {/* Collapsible Quick-Add Bar */}
            <div>
              {!quickAddOpen ? (
                <button
                  type="button"
                  onClick={() => setQuickAddOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orbit-card border border-white/8 hover:border-emerald-500/40 text-xs font-semibold text-slate-300 transition"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" /> Quick Add Task
                </button>
              ) : (
                <form
                  onSubmit={handleQuickAdd}
                  className="rounded-2xl bg-orbit-card border border-white/8 p-2.5 flex flex-wrap items-center gap-2"
                >
                  <input
                    type="text"
                    autoFocus
                    placeholder={`Quick add ${scope === 'work' ? 'Work' : 'Personal'} task and press Enter...`}
                    value={quickTitle}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/8 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
                  />
                  <input
                    type="date"
                    value={quickDue}
                    onChange={(e) => setQuickDue(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/8 text-xs font-mono-num text-slate-200 focus:outline-none"
                  />
                  <select
                    value={quickPriority}
                    onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
                    className="px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/8 text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="urgent" className="bg-orbit-card">Urgent</option>
                    <option value="high" className="bg-orbit-card">High</option>
                    <option value="medium" className="bg-orbit-card">Medium</option>
                    <option value="low" className="bg-orbit-card">Low</option>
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
                      className={`rounded-2xl bg-orbit-card border p-3.5 space-y-3 min-h-[260px] transition ${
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
                                className="p-3 rounded-xl bg-orbit-bg border border-white/6 hover:border-emerald-500/40 cursor-pointer space-y-2 transition group"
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
              <div className="rounded-2xl bg-orbit-card border border-white/8 divide-y divide-white/6 overflow-hidden">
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
                            className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-slate-200 focus:outline-none"
                          >
                            {COLUMNS.map((c) => (
                              <option key={c.id} value={c.id} className="bg-orbit-card">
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
                  <div key={grp.key} className={`rounded-2xl bg-orbit-card border ${grp.tone.split(' ')[1]} p-4 space-y-2.5`}>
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
                              className="p-3 rounded-xl bg-orbit-bg border border-white/6 flex items-center justify-between gap-2"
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
            groceryMasterItems={db.groceryMasterItems || []}
            activeShareShopId={db.activeShareShopId}
            wishlistItems={db.wishlistItems || []}
            wishlistMembers={db.wishlistMembers || []}
            recipes={db.recipes || []}
            mealPlanEntries={db.mealPlanEntries || []}
            mealPlanTemplates={db.mealPlanTemplates || []}
            creatorProfileHandle={db.creatorProfileHandle || ''}
            reusableChecklists={db.reusableChecklists || []}
            onSaveGrocery={(groceryItems) => persistPatch((curr) => ({ ...curr, groceryItems }))}
            onSaveGroceryMaster={(groceryMasterItems) =>
              persistPatch((curr) => ({ ...curr, groceryMasterItems }))
            }
            onSaveActiveShareShopId={(activeShareShopId) =>
              persistPatch((curr) => ({ ...curr, activeShareShopId }))
            }
            onSaveWishlist={(wishlistItems) => persistPatch((curr) => ({ ...curr, wishlistItems }))}
            onSaveWishlistMembers={(wishlistMembers) =>
              persistPatch((curr) => ({ ...curr, wishlistMembers }))
            }
            onSaveRecipes={(recipes) => persistPatch((curr) => ({ ...curr, recipes }))}
            onSaveMealPlanEntries={(mealPlanEntries) =>
              persistPatch((curr) => ({ ...curr, mealPlanEntries }))
            }
            onSaveMealPlanTemplates={(mealPlanTemplates) =>
              persistPatch((curr) => ({ ...curr, mealPlanTemplates }))
            }
            onSaveCreatorHandle={(creatorProfileHandle) =>
              persistPatch((curr) => ({ ...curr, creatorProfileHandle }))
            }
            onSchedulePrepReminder={(date, title) => {
              const now = new Date().toISOString();
              persistPatch((curr) => ({
                ...curr,
                reminders: [
                  {
                    id: `rem_prep_${Date.now().toString(36)}`,
                    title,
                    date,
                    time: '20:00',
                    repeat: 'none',
                    category: 'personal',
                    sourceType: 'manual',
                    done: false,
                    createdAt: now,
                  },
                  ...(curr.reminders || []),
                ],
              }));
            }}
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
            courses={db.courses || []}
            onSaveCourses={(courses) => persistPatch((curr) => ({ ...curr, courses }))}
            creatorProfileHandle={db.creatorProfileHandle || ''}
            onSaveCreatorHandle={(creatorProfileHandle) =>
              persistPatch((curr) => ({ ...curr, creatorProfileHandle }))
            }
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
        <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-emerald-500 text-slate-950 font-semibold text-xs shadow-xl max-w-[90vw] truncate">
          {toast}
        </div>
      )}
    </div>
  );
};
