import type { TaskPriority, TaskStatus } from '../types';

export type TasksTab =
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
export type TasksViewMode = 'kanban' | 'list' | 'deadlines';

export const COLUMNS: Array<{ id: TaskStatus; title: string; accent: string }> = [
  { id: 'backlog', title: 'Backlog', accent: '#94A3B8' },
  { id: 'todo', title: 'To Do', accent: '#6366F1' },
  { id: 'in_progress', title: 'In Progress', accent: '#F59E0B' },
  { id: 'done', title: 'Done', accent: '#10B981' },
];

export const PRIORITY_STYLE: Record<TaskPriority, { label: string; cls: string; order: number }> = {
  urgent: { label: 'Urgent', cls: 'bg-rose-500/20 text-rose-400', order: 0 },
  high: { label: 'High', cls: 'bg-amber-500/20 text-amber-300', order: 1 },
  medium: { label: 'Medium', cls: 'bg-indigo-500/20 text-indigo-300', order: 2 },
  low: { label: 'Low', cls: 'bg-white/8 text-slate-400', order: 3 },
};
