import type { EncryptedVaultBlob } from '../../core/vaultCrypto';

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';
export type TaskWorkspace = 'personal' | 'work';
export type TaskRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export interface TaskSubItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  description?: string;
  workspace: TaskWorkspace;
  status: TaskStatus;
  priority: TaskPriority;
  /** YYYY-MM-DD */
  dueDate?: string;
  /** HH:mm */
  dueTime?: string;
  tags: string[];
  subtasks: TaskSubItem[];
  recurring?: TaskRecurrence;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  deletedAt?: string;
}

export type VaultCategory = 'passwords' | 'banking' | 'identity' | 'address' | 'work' | 'other';

export interface VaultAttachment {
  id: string;
  name: string;
  mimeType: string;
  /** Data URL encrypted inside the AES-256-GCM vault blob */
  dataUrl: string;
  sizeBytes: number;
}

export interface VaultField {
  id: string;
  label: string;
  value: string;
  /** Masked with dots until user clicks Reveal (still 1-click copyable!) */
  sensitive?: boolean;
}

export interface VaultCard {
  id: string;
  title: string;
  category: VaultCategory;
  fields: VaultField[];
  attachments?: VaultAttachment[];
  notes?: string;
  pinned?: boolean;
  updatedAt: string;
}

export interface VaultPlaintextData {
  version: number;
  cards: VaultCard[];
  updatedAt: string;
}

export interface NotePage {
  id: string;
  sectionId: string;
  title: string;
  /** Rich HTML content edited inside the OneNote-style canvas */
  contentHtml: string;
  tags: string[];
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NoteSection {
  id: string;
  name: string;
  color: string;
}

export interface FocusSessionLog {
  id: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  taskId?: string;
  taskTitle?: string;
  completedAt: string;
}

export type ReminderRepeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export type ReminderCategory = 'personal' | 'work' | 'birthday' | 'bill' | 'health' | 'other';

export interface CalendarReminder {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  /** Optional HH:mm */
  time?: string;
  repeat: ReminderRepeat;
  category: ReminderCategory;
  notes?: string;
  done?: boolean;
  /** Tracks which YYYY-MM-DD occurrences were checked off for repeating reminders */
  completedDates?: string[];
  createdAt: string;
}

export interface TasksDatabase {
  version: number;
  tasks: TaskItem[];
  /** Calendar & recurring reminders */
  reminders?: CalendarReminder[];
  /** OneNote-style notebooks/sections and rich pages */
  noteSections?: NoteSection[];
  notePages?: NotePage[];
  /** Focus / Pomodoro daily logs & quick scratchpad */
  focusSessions?: FocusSessionLog[];
  dailyTop3Ids?: string[];
  scratchpad?: string;
  /** AES-256-GCM encrypted personal details vault — only decryptable inside Orbit Hub */
  encryptedVault?: EncryptedVaultBlob;
  updatedAt: string;
}
