import { lazy } from 'react';
import { lazyWithRetry } from './chunkRecovery';
import { APP_VERSION } from './version';
import type { MicroAppDefinition } from './types';

const FinanceApp = lazy(() =>
  lazyWithRetry(() => import('../micro-apps/finance/FinanceApp').then((m) => ({ default: m.FinanceApp })))
);
const TasksApp = lazy(() =>
  lazyWithRetry(() => import('../micro-apps/tasks/TasksApp').then((m) => ({ default: m.TasksApp })))
);
const HabitsApp = lazy(() =>
  lazyWithRetry(() => import('../micro-apps/habits/HabitsApp').then((m) => ({ default: m.HabitsApp })))
);
const TravelApp = lazy(() =>
  lazyWithRetry(() => import('../micro-apps/travel/TravelApp').then((m) => ({ default: m.TravelApp })))
);
const ArcadeApp = lazy(() =>
  lazyWithRetry(() => import('../micro-apps/arcade/ArcadeApp').then((m) => ({ default: m.ArcadeApp })))
);
const CommunityApp = lazy(() =>
  lazyWithRetry(() => import('../micro-apps/community/CommunityApp').then((m) => ({ default: m.CommunityApp })))
);

/**
 * Orbit Micro-App Registry (Code-Split via React.lazy for instant startup)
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
    version: APP_VERSION,
    component: FinanceApp,
  },
  {
    id: 'tasks',
    name: 'Life Desk',
    tagline: 'Tasks, Calendar Reminders, Goals, Notes, Focus & Vault',
    description:
      'All-in-one personal desk: unified Tasks (Board/List/Agenda), Calendar & Reminders, Life Goals, OneNote-style Notes, Pomodoro Focus, and AES-256 Vault.',
    iconName: 'check-square',
    accent: '#6366F1',
    status: 'active',
    version: APP_VERSION,
    component: TasksApp,
  },
  {
    id: 'habits',
    name: 'Habits & Fitness',
    tagline: 'Daily Streaks, Gym Planner & Running Log',
    description:
      'Track daily habits with a 12-week heatmap, plan gym splits with live sets/reps/weights & last-session reference, PRs, and running pace.',
    iconName: 'dumbbell',
    accent: '#F59E0B',
    status: 'active',
    version: APP_VERSION,
    component: HabitsApp,
  },
  {
    id: 'travel',
    name: 'Planner',
    tagline: 'Trips, Routes, Stays & Event Planner',
    description:
      'Complete Trip & Event Planner: day-by-day routes, Google Maps, budget vs actuals, trip splits, guest RSVPs, vendors, and Calendar sync.',
    iconName: 'compass',
    accent: '#06B6D4',
    status: 'active',
    version: APP_VERSION,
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
    version: APP_VERSION,
    component: ArcadeApp,
  },
  {
    id: 'community',
    name: 'Community',
    tagline: 'Open Bug Reports, Feature Roadmap & Support',
    description:
      'Open community board for reporting bugs, suggesting features, tracking scheduled releases with Admin Vignesh R, and supporting Orbit Hub.',
    iconName: 'message-square',
    accent: '#F59E0B',
    status: 'active',
    version: APP_VERSION,
    component: CommunityApp,
  },
];
