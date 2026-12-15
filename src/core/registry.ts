import type { MicroAppDefinition } from './types';
import { FinanceApp } from '../micro-apps/finance/FinanceApp';
import { TasksApp } from '../micro-apps/tasks/TasksApp';

/**
 * Orbit Micro-App Registry
 * To add a new micro-app later, create its folder under `src/micro-apps/<id>/`
 * and register it in this array — it will automatically appear in the Desktop Dock,
 * Mobile Nav, Hub Launcher, and participate in Google Drive Sync.
 */
export const MICRO_APPS: MicroAppDefinition[] = [
  {
    id: 'finance',
    name: 'Finances',
    tagline: 'Ledger, Accounts, Budgets & Analytics',
    description:
      'Complete personal & household finance tracker pre-loaded with your CSV export, multi-account balances, budgets, and Google Drive sync.',
    iconName: 'wallet',
    accent: '#10B981',
    status: 'active',
    version: '1.0.0',
    component: FinanceApp,
  },
  {
    id: 'tasks',
    name: 'Tasks & Vault',
    tagline: 'Kanban, Deadlines, Personal/Work & Encrypted Vault',
    description:
      'Drag-and-drop Kanban board, To-Do list, deadline tracker for Personal & Work, plus an AES-256 encrypted Personal Info Vault for 1-click copy.',
    iconName: 'check-square',
    accent: '#6366F1',
    status: 'active',
    version: '1.0.0',
    component: TasksApp,
  },
  {
    id: 'habits',
    name: 'Habits',
    tagline: 'Streaks & daily routines',
    description: 'Track daily habits with heatmaps and gentle mobile reminders.',
    iconName: 'flame',
    accent: '#F59E0B',
    status: 'coming-soon',
    version: 'Planned',
  },
  {
    id: 'notes',
    name: 'Notes',
    tagline: 'Quick markdown vault',
    description: 'Offline-first markdown notes and snippets synced between Windows and Android.',
    iconName: 'file-text',
    accent: '#06B6D4',
    status: 'coming-soon',
    version: 'Planned',
  },
];
