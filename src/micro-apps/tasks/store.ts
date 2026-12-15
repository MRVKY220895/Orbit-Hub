import { loadMicroAppData, saveMicroAppData } from '../../core/db';
import type { TasksDatabase } from './types';

export const TASKS_APP_ID = 'tasks';

export function createEmptyTasksDB(): TasksDatabase {
  return {
    version: 1,
    tasks: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function loadTasksDB(profileId: string): Promise<TasksDatabase> {
  const existing = await loadMicroAppData<TasksDatabase>(profileId, TASKS_APP_ID);
  if (existing && Array.isArray(existing.tasks)) {
    return existing;
  }
  const clean = createEmptyTasksDB();
  await saveMicroAppData(profileId, TASKS_APP_ID, clean);
  return clean;
}

export async function saveTasksDB(profileId: string, db: TasksDatabase): Promise<TasksDatabase> {
  const next: TasksDatabase = {
    ...db,
    updatedAt: new Date().toISOString(),
  };
  await saveMicroAppData(profileId, TASKS_APP_ID, next);
  return next;
}

export function getDeadlineBadge(dueDate?: string): {
  label: string;
  tone: 'overdue' | 'today' | 'soon' | 'future' | 'none';
} {
  if (!dueDate) return { label: '', tone: 'none' };
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  if (dueDate < todayKey) {
    const diffMs = new Date(`${todayKey}T00:00:00`).getTime() - new Date(`${dueDate}T00:00:00`).getTime();
    const days = Math.max(1, Math.round(diffMs / 86400000));
    return { label: `${days}d overdue`, tone: 'overdue' };
  }
  if (dueDate === todayKey) {
    return { label: 'Due Today', tone: 'today' };
  }
  const diffMs = new Date(`${dueDate}T00:00:00`).getTime() - new Date(`${todayKey}T00:00:00`).getTime();
  const days = Math.round(diffMs / 86400000);
  if (days === 1) return { label: 'Tomorrow', tone: 'soon' };
  if (days <= 3) return { label: `In ${days}d`, tone: 'soon' };
  const d = new Date(`${dueDate}T00:00:00`);
  return {
    label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    tone: 'future',
  };
}
