import type { MicroAppDefinition } from './types';
import { FinanceApp } from '../micro-apps/finance/FinanceApp';
import { TasksApp } from '../micro-apps/tasks/TasksApp';
import { HabitsApp } from '../micro-apps/habits/HabitsApp';
import { TravelApp } from '../micro-apps/travel/TravelApp';
import { ArcadeApp } from '../micro-apps/arcade/ArcadeApp';

/**
 * Orbit Micro-App Registry
 * To add a new micro-app later, create its folder under `src/micro-apps/<id>/`
 * and register it in this array — it will automatically appear in the Desktop Dock,
 * Mobile Nav, Hub Launcher, and participate in Google Drive & Offline Folder Sync.
 */
export const MICRO_APPS: MicroAppDefinition[] = [
  {
    id: 'finance',
    name: 'Finances',
    tagline: 'Ledger, Accounts, Budgets & Analytics',
    description:
      'Complete personal & household finance tracker with multi-account balances, payday splits, bills, shared splits, and Google Drive sync.',
    iconName: 'wallet',
    accent: '#10B981',
    status: 'active',
    version: '3.4.0',
    component: FinanceApp,
  },
  {
    id: 'tasks',
    name: 'Life Desk',
    tagline: 'Kanban, Calendar Reminders, Notes, Focus & Vault',
    description:
      'All-in-one personal desk: Kanban & To-Do boards, Calendar & Recurring Reminders, OneNote-style Notes, Pomodoro Focus, and AES-256 Encrypted Vault.',
    iconName: 'check-square',
    accent: '#6366F1',
    status: 'active',
    version: '3.4.0',
    component: TasksApp,
  },
  {
    id: 'habits',
    name: 'Habits & Fitness',
    tagline: 'Daily Streaks, Gym Planner & Running Log',
    description:
      'Track daily habits with a 12-week heatmap, plan gym splits with live sets/reps/weights, PRs & body weight, and log running pace & distance.',
    iconName: 'dumbbell',
    accent: '#F59E0B',
    status: 'active',
    version: '3.4.0',
    component: HabitsApp,
  },
  {
    id: 'travel',
    name: 'Travel Planner',
    tagline: 'E2E Trips, Day Routes, Maps & Stays',
    description:
      'Plan trips end-to-end: dates & days, day-by-day places to visit, leg distances, 1-click Google Maps multi-stop routes, stays, transport & packing.',
    iconName: 'compass',
    accent: '#06B6D4',
    status: 'active',
    version: '3.4.0',
    component: TravelApp,
  },
  {
    id: 'arcade',
    name: 'Arcade',
    tagline: 'Snake Xenzia, Tetris, 2048 & Memory',
    description:
      'Modular offline mini-games hub for quick brain breaks — Snake Xenzia (Nokia LCD & Neon), Tetris, 2048, Memory Match, and synced high scores.',
    iconName: 'gamepad',
    accent: '#A855F7',
    status: 'active',
    version: '3.4.0',
    component: ArcadeApp,
  },
];
