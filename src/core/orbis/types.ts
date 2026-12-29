import type { TransactionType } from '../../micro-apps/finance/types';
import type { PantryStockStatus } from '../../micro-apps/tasks/types';
import type { OrbisPlanDraft } from './agentPlanner';

export type OrbisActionKind =
  | 'add_transaction'
  | 'add_grocery'
  | 'add_task'
  | 'add_reminder'
  | 'log_run'
  | 'toggle_habit'
  | 'navigate';

export interface OrbisBaseAction {
  id: string;
  kind: OrbisActionKind;
  confidence: number; // 0..1
  reason: string; // e.g., "Learned from 8 past entries" or "Keyword match"
  sourceToken?: string; // Key token for self-learning alias storage
}

export interface OrbisTransactionAction extends OrbisBaseAction {
  kind: 'add_transaction';
  txType: TransactionType;
  amount: number;
  category: string;
  subCategory?: string;
  account: string;
  toAccount?: string;
  notes: string;
  date: string; // YYYY-MM-DD
}

export interface OrbisGroceryAction extends OrbisBaseAction {
  kind: 'add_grocery';
  name: string;
  qty: string;
  qtyValue?: number;
  qtyUnit?: string;
  category: string;
  stockStatus: PantryStockStatus;
  existingId?: string;
}

export interface OrbisTaskAction extends OrbisBaseAction {
  kind: 'add_task';
  title: string;
  dueDate?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  workspace: 'personal' | 'work';
}

export interface OrbisReminderAction extends OrbisBaseAction {
  kind: 'add_reminder';
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
}

export interface OrbisRunAction extends OrbisBaseAction {
  kind: 'log_run';
  distanceKm: number;
  durationMin: number;
  date: string;
  route?: string;
}

export interface OrbisHabitAction extends OrbisBaseAction {
  kind: 'toggle_habit';
  habitId: string;
  habitName: string;
  date: string;
}

export interface OrbisNavigateAction extends OrbisBaseAction {
  kind: 'navigate';
  appId: string;
  label: string;
}

export type OrbisAction =
  | OrbisTransactionAction
  | OrbisGroceryAction
  | OrbisTaskAction
  | OrbisReminderAction
  | OrbisRunAction
  | OrbisHabitAction
  | OrbisNavigateAction;

export interface OrbisAliasRule {
  token: string;
  category: string;
  subCategory?: string;
  account?: string;
  txType?: TransactionType;
  hits: number;
  updatedAt: string;
}

export interface OrbisParsedResult {
  intent: 'action' | 'query' | 'chat';
  actions: OrbisAction[];
  queryKind?:
    | 'balance'
    | 'spend_category'
    | 'spend_month'
    | 'grocery_needed'
    | 'due_today'
    | 'habits_today'
    | 'next_trip';
  queryParam?: string;
  queryMonth?: string;
}

export interface OrbisHistoryStats {
  categories: string[];
  subCategoriesMap: Record<string, string[]>;
  accounts: string[];
  hubAccount: string;
  tokenMap: Map<
    string,
    Array<{
      category: string;
      subCategory?: string;
      account: string;
      txType: TransactionType;
      score: number;
      hits: number;
    }>
  >;
  categoryAccountCounts: Map<string, Map<string, number>>;
  groceryNames: Array<{ id: string; name: string; category: string }>;
  habitNames: Array<{ id: string; name: string }>;
}

export interface OrbisUndoRecord {
  id: string;
  label: string;
  appId: 'finance' | 'tasks' | 'habits';
  createdRecordId: string;
  previousGroceryItem?: unknown;
  previousHabitDates?: string[];
  /** Present when multiple Brain Dump actions were committed together for one-click Undo all */
  batchItems?: OrbisUndoRecord[];
  timestamp: string;
}

export type OrbisAiProvider = 'core' | 'neural' | 'gemini';

export interface OrbisAiConfig {
  provider: OrbisAiProvider;
  geminiApiKey: string;
  geminiModel: string;
  useGeminiVoice?: boolean;
  geminiVoiceName?: string;
  geminiTtsModel?: string;
}

export interface OrbisChatMessage {
  id: string;
  role: 'user' | 'orbis';
  text: string;
  engine?: OrbisAiProvider;
  actions?: OrbisAction[];
  executedIds?: string[];
  undo?: OrbisUndoRecord;
  quickReplies?: string[];
  planDraft?: OrbisPlanDraft;
  planSaved?: boolean;
  followUpPlan?: {
    targetAppId: 'travel' | 'habits' | 'finance' | 'tasks';
    targetAppLabel: string;
    plan: OrbisPlanDraft;
  };
  createdAt: string;
}

export interface NeuralModelOption {
  id: string;
  label: string;
  sizeLabel: string;
  vramLabel: string;
  note: string;
}

export type NeuralPhase =
  | 'idle'
  | 'unsupported'
  | 'checking'
  | 'downloading'
  | 'ready'
  | 'generating'
  | 'error';

export interface NeuralStatus {
  phase: NeuralPhase;
  modelId: string | null;
  progress: number; // 0..1
  message: string;
  webGpuAvailable: boolean;
}
