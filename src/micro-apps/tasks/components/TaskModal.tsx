import React, { useEffect, useState } from 'react';
import { orbitConfirm } from '../../../shell/ConfirmDialog';
import { X, Plus, Trash2, CheckSquare, Square, Calendar, Tag } from 'lucide-react';
import type {
  TaskItem,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
  TaskSubItem,
  TaskWorkspace,
} from '../types';

interface TaskModalProps {
  isOpen: boolean;
  editing: TaskItem | null;
  defaultStatus?: TaskStatus;
  defaultWorkspace?: TaskWorkspace;
  onClose: () => void;
  onSave: (task: TaskItem) => void;
  onDelete?: (id: string) => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  editing,
  defaultStatus = 'todo',
  defaultWorkspace = 'personal',
  onClose,
  onSave,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [workspace, setWorkspace] = useState<TaskWorkspace>(defaultWorkspace);
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [recurring, setRecurring] = useState<TaskRecurrence>('none');
  const [tagsText, setTagsText] = useState('');
  const [subtasks, setSubtasks] = useState<TaskSubItem[]>([]);
  const [newSubText, setNewSubText] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editing) {
      setTitle(editing.title);
      setDescription(editing.description || '');
      setWorkspace(editing.workspace);
      setStatus(editing.status);
      setPriority(editing.priority);
      setDueDate(editing.dueDate || '');
      setDueTime(editing.dueTime || '');
      setRecurring(editing.recurring || 'none');
      setTagsText((editing.tags || []).join(', '));
      setSubtasks(editing.subtasks ? editing.subtasks.map((s) => ({ ...s })) : []);
    } else {
      setTitle('');
      setDescription('');
      setWorkspace(defaultWorkspace);
      setStatus(defaultStatus);
      setPriority('medium');
      setDueDate('');
      setDueTime('');
      setRecurring('none');
      setTagsText('');
      setSubtasks([]);
    }
    setNewSubText('');
  }, [isOpen, editing, defaultStatus, defaultWorkspace]);

  if (!isOpen) return null;

  const addSubtask = () => {
    if (!newSubText.trim()) return;
    setSubtasks((prev) => [
      ...prev,
      { id: `sub_${Date.now().toString(36)}`, text: newSubText.trim(), done: false },
    ]);
    setNewSubText('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const nowIso = new Date().toISOString();
    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const item: TaskItem = {
      id: editing?.id || `tsk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      title: title.trim(),
      description: description.trim() || undefined,
      workspace,
      status,
      priority,
      dueDate: dueDate || undefined,
      dueTime: dueTime || undefined,
      recurring,
      tags,
      subtasks,
      createdAt: editing?.createdAt || nowIso,
      updatedAt: nowIso,
      completedAt: status === 'done' ? editing?.completedAt || nowIso : undefined,
    };
    onSave(item);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-orbit-card border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <h2 className="text-base font-semibold text-white">
            {editing ? 'Edit Task' : 'New Task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[85vh] overflow-y-auto">
          {/* Workspace Switcher: Personal vs Work */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-orbit-bg border border-white/6">
            {(['personal', 'work'] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWorkspace(w)}
                className={`py-2 rounded-lg text-xs font-semibold capitalize transition ${
                  workspace === w
                    ? w === 'personal'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                    : 'text-slate-400 hover:text-white border border-transparent'
                }`}
              >
                {w === 'personal' ? 'Personal' : 'Work'}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
              Task Title *
            </label>
            <input
              type="text"
              required
              autoFocus
              placeholder="e.g. Renew car insurance, Prepare sprint demo..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                Status (Kanban)
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="backlog" className="bg-orbit-card">Backlog</option>
                <option value="todo" className="bg-orbit-card">To Do</option>
                <option value="in_progress" className="bg-orbit-card">In Progress</option>
                <option value="done" className="bg-orbit-card">Done</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="urgent" className="bg-orbit-card">Urgent</option>
                <option value="high" className="bg-orbit-card">High</option>
                <option value="medium" className="bg-orbit-card">Medium</option>
                <option value="low" className="bg-orbit-card">Low</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Deadline
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                Time
              </label>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                Repeat
              </label>
              <select
                value={recurring}
                onChange={(e) => setRecurring(e.target.value as TaskRecurrence)}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="none" className="bg-orbit-card">One-time</option>
                <option value="daily" className="bg-orbit-card">Daily</option>
                <option value="weekly" className="bg-orbit-card">Weekly</option>
                <option value="monthly" className="bg-orbit-card">Monthly</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
              <Tag className="w-3 h-3" /> Tags (comma separated)
            </label>
            <input
              type="text"
              placeholder="e.g. Home, Office, Docs, Health"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
            />
          </div>

          {/* Subtasks / Checklist */}
          <div className="space-y-2">
            <label className="block text-[11px] uppercase tracking-wider text-slate-400">
              Checklist ({subtasks.filter((s) => s.done).length}/{subtasks.length})
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="Add a checklist step..."
                value={newSubText}
                onChange={(e) => setNewSubText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSubtask();
                  }
                }}
                className="flex-1 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={addSubtask}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-emerald-400 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            {subtasks.length > 0 && (
              <div className="space-y-1">
                {subtasks.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/6 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSubtasks((prev) =>
                          prev.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x))
                        )
                      }
                      className="flex items-center gap-2 text-left min-w-0 flex-1"
                    >
                      {s.done ? (
                        <CheckSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      )}
                      <span className={s.done ? 'line-through text-slate-500 truncate' : 'text-slate-200 truncate'}>
                        {s.text}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubtasks((prev) => prev.filter((x) => x.id !== s.id))}
                      className="p-0.5 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1">
              Notes / Details
            </label>
            <textarea
              rows={2}
              placeholder="Optional context, links, or notes..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/8">
            {editing && onDelete ? (
              <button
                type="button"
                onClick={async () => {
                  if (await orbitConfirm({ title: 'Delete Task', message: `Delete task "${editing.title}"?` })) {
                    onDelete(editing.id);
                    onClose();
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-xs font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs"
              >
                {editing ? 'Save Changes' : 'Create Task'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
