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

export type VaultCategory = 'identity' | 'banking' | 'address' | 'work' | 'logins' | 'other';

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
  notes?: string;
  pinned?: boolean;
  updatedAt: string;
}

export interface VaultPlaintextData {
  version: number;
  cards: VaultCard[];
  updatedAt: string;
}

export interface TasksDatabase {
  version: number;
  tasks: TaskItem[];
  /** AES-256-GCM encrypted personal details vault — only decryptable inside Orbit Hub */
  encryptedVault?: EncryptedVaultBlob;
  updatedAt: string;
}
