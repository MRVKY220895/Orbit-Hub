import { loadMicroAppData, saveMicroAppData } from '../db';
import { formatMoney } from '../currency';
import {
  computeAccountBalances,
  getEffectiveSubCategories,
  getEnvelopeMonthAmount,
  getMonthKey,
  loadFinanceDB,
  saveFinanceDB,
} from '../../micro-apps/finance/store';
import type { FinanceDatabase, Transaction } from '../../micro-apps/finance/types';
import { loadTasksDB, saveTasksDB } from '../../micro-apps/tasks/store';
import type {
  CalendarReminder,
  GroceryCategory,
  GroceryPantryItem,
  GroceryQtyUnit,
  TaskItem,
  TasksDatabase,
} from '../../micro-apps/tasks/types';
import { loadHabitsDB, saveHabitsDB } from '../../micro-apps/habits/store';
import type { HabitsDatabase, RunLog } from '../../micro-apps/habits/types';
import { loadTravelDB } from '../../micro-apps/travel/store';
import type { TravelDatabase } from '../../micro-apps/travel/types';
import { buildOrbisHistory, normalizeText, todayIso } from './parser';
import type {
  OrbisAction,
  OrbisAliasRule,
  OrbisHistoryStats,
  OrbisParsedResult,
  OrbisTransactionAction,
  OrbisUndoRecord,
} from './types';

export const ORBIS_APP_ID = 'orbis';

interface OrbisAliasStore {
  version: number;
  aliases: OrbisAliasRule[];
  updatedAt: string;
}

export interface OrbisContextData {
  profileId: string;
  currency: string;
  fin: FinanceDatabase | null;
  tasks: TasksDatabase | null;
  habits: HabitsDatabase | null;
  travel: TravelDatabase | null;
  history: OrbisHistoryStats;
  aliases: OrbisAliasRule[];
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function formatDisplayTime(dateIso: string): string {
  const parts = dateIso.split('-').map(Number);
  const now = new Date();
  const d =
    parts.length === 3 && parts.every((n) => Number.isFinite(n))
      ? new Date(parts[0], parts[1] - 1, parts[2], now.getHours(), now.getMinutes())
      : now;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function toTimestampIso(dateIso: string): string {
  const parts = dateIso.split('-').map(Number);
  const now = new Date();
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    const d = new Date(parts[0], parts[1] - 1, parts[2], now.getHours(), now.getMinutes(), now.getSeconds());
    return d.toISOString();
  }
  return now.toISOString();
}

export async function loadOrbisAliases(profileId: string): Promise<OrbisAliasRule[]> {
  const stored = await loadMicroAppData<OrbisAliasStore>(profileId, ORBIS_APP_ID);
  if (stored && Array.isArray(stored.aliases)) return stored.aliases;
  return [];
}

export async function saveOrbisAliases(profileId: string, aliases: OrbisAliasRule[]): Promise<void> {
  await saveMicroAppData<OrbisAliasStore>(profileId, ORBIS_APP_ID, {
    version: 1,
    aliases: aliases.slice(0, 300),
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Self-learning feedback loop: when the user changes a predicted category/subCategory/account
 * on a preview card and presses Confirm, ORBIS remembers that token forever on this profile.
 */
export async function learnOrbisAlias(
  profileId: string,
  token: string,
  correction: {
    category: string;
    subCategory?: string;
    account?: string;
    txType?: OrbisTransactionAction['txType'];
  }
): Promise<OrbisAliasRule[]> {
  const clean = normalizeText(token);
  if (!clean || clean.length < 2) return loadOrbisAliases(profileId);
  const existing = await loadOrbisAliases(profileId);
  const idx = existing.findIndex((r) => normalizeText(r.token) === clean);
  const nowIso = new Date().toISOString();
  const next = [...existing];
  if (idx >= 0) {
    next[idx] = {
      ...next[idx],
      category: correction.category,
      subCategory: correction.subCategory,
      account: correction.account,
      txType: correction.txType,
      hits: (next[idx].hits || 0) + 1,
      updatedAt: nowIso,
    };
  } else {
    next.unshift({
      token: clean,
      category: correction.category,
      subCategory: correction.subCategory,
      account: correction.account,
      txType: correction.txType,
      hits: 1,
      updatedAt: nowIso,
    });
  }
  await saveOrbisAliases(profileId, next);
  return next;
}

export async function clearOrbisAliases(profileId: string): Promise<void> {
  await saveOrbisAliases(profileId, []);
}

export async function loadOrbisContext(
  profileId: string,
  profileName: string,
  currency: string
): Promise<OrbisContextData> {
  const [fin, tasks, habits, travel, aliases] = await Promise.all([
    loadFinanceDB(profileId, profileName, currency).catch(() => null),
    loadTasksDB(profileId).catch(() => null),
    loadHabitsDB(profileId).catch(() => null),
    loadTravelDB(profileId).catch(() => null),
    loadOrbisAliases(profileId).catch(() => []),
  ]);

  // Ensure effective sub-categories from defaults + history are reflected in the parser index
  const effectiveFin: FinanceDatabase | null = fin
    ? {
        ...fin,
        subCategories: getEffectiveSubCategories(fin),
      }
    : null;

  return {
    profileId,
    currency: fin?.currency || currency || 'INR',
    fin: effectiveFin,
    tasks,
    habits,
    travel,
    history: buildOrbisHistory(effectiveFin, tasks, habits),
    aliases,
  };
}

export async function executeOrbisAction(
  profileId: string,
  profileName: string,
  currency: string,
  action: OrbisAction
): Promise<{ message: string; undo?: OrbisUndoRecord; navigateTo?: string }> {
  const nowIso = new Date().toISOString();

  if (action.kind === 'navigate') {
    return { message: `Opened ${action.label}.`, navigateTo: action.appId };
  }

  if (action.kind === 'add_transaction') {
    const fin = await loadFinanceDB(profileId, profileName, currency);
    const amount = Math.max(0.01, Math.round(Number(action.amount) * 100) / 100);
    const tx: Transaction = {
      id: makeId('orbtx'),
      timestamp: toTimestampIso(action.date),
      displayTime: formatDisplayTime(action.date),
      type: action.txType,
      amount,
      category: action.category.trim() || 'Others',
      subCategory: action.subCategory?.trim() || undefined,
      account: action.account.trim() || fin.paydayPlan?.hubAccount || fin.accounts[0]?.name || 'Cash',
      toAccount: action.txType === 'transfer' ? action.toAccount?.trim() || undefined : undefined,
      notes: action.notes.trim(),
      updatedAt: nowIso,
    };

    const nextAccounts = [...fin.accounts];
    const ensureAccount = (name: string) => {
      if (name && !nextAccounts.some((a) => a.name.toLowerCase() === name.toLowerCase())) {
        nextAccounts.push({
          name,
          openingBalance: 0,
          color: '#10B981',
          group: 'bank',
          updatedAt: nowIso,
        });
      }
    };
    ensureAccount(tx.account);
    if (tx.toAccount) ensureAccount(tx.toAccount);

    const nextCategories = [...(fin.customCategories || [])];
    if (
      tx.type !== 'transfer' &&
      !nextCategories.some((c) => c.toLowerCase() === tx.category.toLowerCase())
    ) {
      nextCategories.push(tx.category);
    }

    await saveFinanceDB(profileId, {
      ...fin,
      accounts: nextAccounts,
      customCategories: nextCategories,
      transactions: [tx, ...fin.transactions],
    });

    const formatted = formatMoney(amount, fin.currency || currency);
    const label =
      tx.type === 'transfer'
        ? `Transfer ${formatted} (${tx.account} → ${tx.toAccount || 'Account'})`
        : `${tx.type === 'income' ? 'Income' : 'Expense'} ${formatted} · ${tx.category}${
            tx.subCategory ? ` › ${tx.subCategory}` : ''
          } (${tx.account})`;

    return {
      message: `Logged ${label}.`,
      undo: {
        id: makeId('undo'),
        label,
        appId: 'finance',
        createdRecordId: tx.id,
        timestamp: nowIso,
      },
    };
  }

  if (action.kind === 'add_grocery') {
    const tdb = await loadTasksDB(profileId);
    const items = [...(tdb.groceryItems || [])];
    const existingIdx = action.existingId
      ? items.findIndex((i) => i.id === action.existingId)
      : items.findIndex((i) => normalizeText(i.name) === normalizeText(action.name));

    let previousGroceryItem: GroceryPantryItem | undefined;
    let createdRecordId = '';

    if (existingIdx >= 0) {
      previousGroceryItem = { ...items[existingIdx] };
      createdRecordId = items[existingIdx].id;
      items[existingIdx] = {
        ...items[existingIdx],
        qty: action.qty || items[existingIdx].qty,
        qtyValue: action.qtyValue ?? items[existingIdx].qtyValue,
        qtyUnit: (action.qtyUnit as GroceryQtyUnit) || items[existingIdx].qtyUnit,
        stockStatus: action.stockStatus,
        lastCheckedOn: todayIso(),
        updatedAt: nowIso,
      };
    } else {
      const validCats: GroceryCategory[] = [
        'Food', 'Non Food', 'Produce', 'Dairy & Eggs', 'Grains & Staples',
        'Spices & Oils', 'Snacks & Drinks', 'Cleaning & Home', 'Personal Care', 'Other',
      ];
      const cat: GroceryCategory = validCats.includes(action.category as GroceryCategory)
        ? (action.category as GroceryCategory)
        : 'Food';
      const created: GroceryPantryItem = {
        id: makeId('grc'),
        name: action.name.trim(),
        qty: action.qty || '',
        qtyValue: action.qtyValue,
        qtyUnit: (action.qtyUnit as GroceryQtyUnit) || '',
        category: cat,
        stockStatus: action.stockStatus,
        lastCheckedOn: todayIso(),
        checked: false,
        updatedAt: nowIso,
      };
      createdRecordId = created.id;
      items.unshift(created);
    }

    await saveTasksDB(profileId, { ...tdb, groceryItems: items });
    const statusText = action.stockStatus === 'running_low' ? 'Running Low' : 'Need to Buy';
    return {
      message: `${existingIdx >= 0 ? 'Updated' : 'Added'} "${action.name}"${action.qty ? ` (${action.qty})` : ''} → ${statusText}.`,
      undo: {
        id: makeId('undo'),
        label: `Grocery "${action.name}"`,
        appId: 'tasks',
        createdRecordId,
        previousGroceryItem,
        timestamp: nowIso,
      },
    };
  }

  if (action.kind === 'add_task') {
    const tdb = await loadTasksDB(profileId);
    const task: TaskItem = {
      id: makeId('tsk'),
      title: action.title.trim(),
      workspace: action.workspace,
      status: 'todo',
      priority: action.priority,
      dueDate: action.dueDate,
      tags: ['orbis'],
      subtasks: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await saveTasksDB(profileId, { ...tdb, tasks: [task, ...tdb.tasks] });
    return {
      message: `Added task "${task.title}"${task.dueDate ? ` (due ${task.dueDate})` : ''}.`,
      undo: {
        id: makeId('undo'),
        label: `Task "${task.title}"`,
        appId: 'tasks',
        createdRecordId: task.id,
        timestamp: nowIso,
      },
    };
  }

  if (action.kind === 'add_reminder') {
    const tdb = await loadTasksDB(profileId);
    const rem: CalendarReminder = {
      id: makeId('rem'),
      title: action.title.trim(),
      date: action.date,
      time: action.time,
      repeat: 'none',
      category: 'personal',
      icon: 'bell',
      sourceType: 'manual',
      done: false,
      createdAt: nowIso,
    };
    await saveTasksDB(profileId, { ...tdb, reminders: [rem, ...(tdb.reminders || [])] });
    return {
      message: `Scheduled reminder "${rem.title}" on ${rem.date}${rem.time ? ` at ${rem.time}` : ''}.`,
      undo: {
        id: makeId('undo'),
        label: `Reminder "${rem.title}"`,
        appId: 'tasks',
        createdRecordId: rem.id,
        timestamp: nowIso,
      },
    };
  }

  if (action.kind === 'log_run') {
    const hdb = await loadHabitsDB(profileId);
    const km = Math.max(0.1, Number(action.distanceKm));
    const mins = Math.max(1, Number(action.durationMin));
    const run: RunLog = {
      id: makeId('run'),
      date: action.date,
      distanceKm: km,
      durationMin: mins,
      paceMinPerKm: Math.round((mins / km) * 100) / 100,
      route: action.route,
      effort: 'moderate',
      notes: 'Logged by ORBIS',
      createdAt: nowIso,
    };
    await saveHabitsDB(profileId, { ...hdb, runs: [run, ...hdb.runs] });
    return {
      message: `Logged ${km} km run in ${mins} min (${run.paceMinPerKm.toFixed(2)} min/km).`,
      undo: {
        id: makeId('undo'),
        label: `${km} km run`,
        appId: 'habits',
        createdRecordId: run.id,
        timestamp: nowIso,
      },
    };
  }

  // toggle_habit
  const hdb = await loadHabitsDB(profileId);
  const idx = hdb.habits.findIndex((h) => h.id === action.habitId);
  if (idx < 0) {
    return { message: `Could not find habit "${action.habitName}".` };
  }
  const previousHabitDates = [...hdb.habits[idx].completedDates];
  const exists = previousHabitDates.includes(action.date);
  const nextDates = exists
    ? previousHabitDates.filter((d) => d !== action.date)
    : [...previousHabitDates, action.date];
  const nextHabits = [...hdb.habits];
  nextHabits[idx] = { ...nextHabits[idx], completedDates: nextDates };
  await saveHabitsDB(profileId, { ...hdb, habits: nextHabits });
  return {
    message: exists
      ? `Unchecked habit "${action.habitName}" for ${action.date}.`
      : `Marked habit "${action.habitName}" complete for ${action.date}.`,
    undo: {
      id: makeId('undo'),
      label: `Habit "${action.habitName}"`,
      appId: 'habits',
      createdRecordId: action.habitId,
      previousHabitDates,
      timestamp: nowIso,
    },
  };
}

export async function executeOrbisBatchActions(
  profileId: string,
  profileName: string,
  currency: string,
  actions: OrbisAction[]
): Promise<{ message: string; undo?: OrbisUndoRecord; navigateTo?: string }> {
  const undoItems: OrbisUndoRecord[] = [];
  const summaries: string[] = [];
  let navigateTo: string | undefined;

  for (const act of actions) {
    const res = await executeOrbisAction(profileId, profileName, currency, act);
    summaries.push(res.message);
    if (res.undo) undoItems.push(res.undo);
    if (res.navigateTo) navigateTo = res.navigateTo;
  }

  const batchUndo: OrbisUndoRecord | undefined =
    undoItems.length > 0
      ? {
          id: makeId('batch'),
          label: `${undoItems.length} Brain Dump item${undoItems.length === 1 ? '' : 's'}`,
          appId: undoItems[0].appId,
          createdRecordId: undoItems[0].createdRecordId,
          batchItems: undoItems,
          timestamp: new Date().toISOString(),
        }
      : undefined;

  return {
    message: `Added ${actions.length} item${actions.length === 1 ? '' : 's'}:\n${summaries.map((s) => `• ${s}`).join('\n')}`,
    undo: batchUndo,
    navigateTo,
  };
}

export async function undoOrbisAction(
  profileId: string,
  profileName: string,
  currency: string,
  undo: OrbisUndoRecord
): Promise<string> {
  if (undo.batchItems && undo.batchItems.length > 0) {
    // Roll back in reverse order so updates to the same grocery item restore accurately
    for (let i = undo.batchItems.length - 1; i >= 0; i--) {
      await undoOrbisAction(profileId, profileName, currency, undo.batchItems[i]);
    }
    return `Undid ${undo.batchItems.length} Brain Dump item${undo.batchItems.length === 1 ? '' : 's'}.`;
  }
  if (undo.appId === 'finance') {
    const fin = await loadFinanceDB(profileId, profileName, currency);
    await saveFinanceDB(profileId, {
      ...fin,
      transactions: fin.transactions.filter((t) => t.id !== undo.createdRecordId),
    });
    return `Undid ${undo.label}.`;
  }

  if (undo.appId === 'tasks') {
    const tdb = await loadTasksDB(profileId);
    if (undo.createdRecordId.startsWith('tsk_')) {
      await saveTasksDB(profileId, {
        ...tdb,
        tasks: tdb.tasks.filter((t) => t.id !== undo.createdRecordId),
      });
    } else if (undo.createdRecordId.startsWith('rem_')) {
      await saveTasksDB(profileId, {
        ...tdb,
        reminders: (tdb.reminders || []).filter((r) => r.id !== undo.createdRecordId),
      });
    } else if (undo.previousGroceryItem) {
      const prev = undo.previousGroceryItem as GroceryPantryItem;
      await saveTasksDB(profileId, {
        ...tdb,
        groceryItems: (tdb.groceryItems || []).map((g) => (g.id === prev.id ? prev : g)),
      });
    } else {
      await saveTasksDB(profileId, {
        ...tdb,
        groceryItems: (tdb.groceryItems || []).filter((g) => g.id !== undo.createdRecordId),
      });
    }
    return `Undid ${undo.label}.`;
  }

  // habits
  const hdb = await loadHabitsDB(profileId);
  if (undo.previousHabitDates) {
    await saveHabitsDB(profileId, {
      ...hdb,
      habits: hdb.habits.map((h) =>
        h.id === undo.createdRecordId ? { ...h, completedDates: undo.previousHabitDates! } : h
      ),
    });
  } else {
    await saveHabitsDB(profileId, {
      ...hdb,
      runs: hdb.runs.filter((r) => r.id !== undo.createdRecordId),
    });
  }
  return `Undid ${undo.label}.`;
}

/** Deterministic local cross-app Q&A strictly from on-device Orbit Hub data (Vault excluded). */
export function answerOrbisQuery(
  parsed: OrbisParsedResult,
  ctx: OrbisContextData,
  now = new Date()
): string {
  const money = (n: number) => formatMoney(n, ctx.currency);
  const today = todayIso(now);

  if (parsed.queryKind === 'balance') {
    if (!ctx.fin || ctx.fin.accounts.length === 0) {
      return 'No accounts found yet. Add an account or log an entry in Finances to track balances.';
    }
    const balances = computeAccountBalances(ctx.fin);
    if (parsed.queryParam) {
      const hit = balances.find(
        (a) => normalizeText(a.name) === normalizeText(parsed.queryParam!)
      );
      if (hit) {
        return `${hit.name} balance: ${money(hit.balance)} (${hit.txCount} transactions).`;
      }
    }
    const total = balances.reduce((s, a) => s + a.balance, 0);
    const lines = balances.slice(0, 6).map((a) => `• ${a.name}: ${money(a.balance)}`);
    return `Total balance: ${money(total)}\n${lines.join('\n')}`;
  }

  if (parsed.queryKind === 'spend_category' || parsed.queryKind === 'spend_month') {
    if (!ctx.fin) return 'Finances data is not loaded yet.';
    const monthKey = parsed.queryMonth || today.slice(0, 7);
    const prevDate = new Date(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)) - 2, 1);
    const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    const matchTx = (t: Transaction, targetMonth: string) => {
      if (t.deletedAt || t.type !== 'expense') return false;
      if (getMonthKey(t.timestamp) !== targetMonth) return false;
      if (parsed.queryKind === 'spend_category' && parsed.queryParam) {
        const q = normalizeText(parsed.queryParam);
        return (
          normalizeText(t.category) === q ||
          normalizeText(t.subCategory || '').includes(q) ||
          normalizeText(t.notes || '').includes(q)
        );
      }
      return true;
    };

    const curr = ctx.fin.transactions.filter((t) => matchTx(t, monthKey));
    const prev = ctx.fin.transactions.filter((t) => matchTx(t, prevKey));
    const total = curr.reduce((s, t) => s + t.amount, 0);
    const prevTotal = prev.reduce((s, t) => s + t.amount, 0);

    let extra = '';
    if (parsed.queryKind === 'spend_category' && parsed.queryParam && ctx.fin.paydayPlan) {
      const env = ctx.fin.paydayPlan.envelopes.find(
        (e) => normalizeText(e.category) === normalizeText(parsed.queryParam!)
      );
      if (env) {
        const cap = getEnvelopeMonthAmount(ctx.fin.paydayPlan, env.id, monthKey);
        if (cap > 0) extra = `\nBudget bucket: ${money(cap - total)} remaining of ${money(cap)}.`;
      }
    }

    const diffStr =
      prevTotal > 0 ? ` (prev month ${money(prevTotal)})` : '';
    const scope =
      parsed.queryKind === 'spend_category' && parsed.queryParam
        ? `on ${parsed.queryParam}`
        : 'total';
    return `Spent ${money(total)} ${scope} in ${monthKey} across ${curr.length} entries${diffStr}.${extra}`;
  }

  if (parsed.queryKind === 'grocery_needed') {
    const list = (ctx.tasks?.groceryItems || []).filter(
      (g) => g.stockStatus === 'out_of_stock' || g.stockStatus === 'running_low'
    );
    if (list.length === 0) {
      return 'Your pantry looks stocked! Nothing is currently marked Need to Buy or Running Low.';
    }
    const buy = list.filter((g) => g.stockStatus === 'out_of_stock');
    const low = list.filter((g) => g.stockStatus === 'running_low');
    const formatItem = (g: GroceryPantryItem) => `• ${g.name}${g.qty ? ` (${g.qty})` : ''}`;
    const out: string[] = [];
    if (buy.length > 0) out.push(`Need to Buy (${buy.length}):\n${buy.slice(0, 12).map(formatItem).join('\n')}`);
    if (low.length > 0) out.push(`Running Low (${low.length}):\n${low.slice(0, 6).map(formatItem).join('\n')}`);
    return out.join('\n\n');
  }

  if (parsed.queryKind === 'due_today') {
    const openTasks = (ctx.tasks?.tasks || []).filter(
      (t) => !t.deletedAt && t.status !== 'done' && t.dueDate && t.dueDate <= today
    );
    const rems = (ctx.tasks?.reminders || []).filter((r) => !r.done && r.date === today);
    if (openTasks.length === 0 && rems.length === 0) {
      return 'All clear today! No overdue tasks or reminders scheduled.';
    }
    const lines: string[] = [];
    if (openTasks.length > 0) {
      lines.push(
        `Tasks (${openTasks.length}):\n${openTasks
          .slice(0, 8)
          .map((t) => `• ${t.title}${t.dueDate && t.dueDate < today ? ' (overdue)' : ''}`)
          .join('\n')}`
      );
    }
    if (rems.length > 0) {
      lines.push(
        `Reminders (${rems.length}):\n${rems
          .slice(0, 8)
          .map((r) => `• ${r.title}${r.time ? ` @ ${r.time}` : ''}`)
          .join('\n')}`
      );
    }
    return lines.join('\n\n');
  }

  if (parsed.queryKind === 'habits_today') {
    const habits = ctx.habits?.habits || [];
    if (habits.length === 0) return 'No habits created yet in Habits & Fitness.';
    const done = habits.filter((h) => h.completedDates.includes(today));
    const pending = habits.filter((h) => !h.completedDates.includes(today));
    return `Habits today: ${done.length}/${habits.length} done.${
      pending.length > 0 ? `\nLeft: ${pending.map((h) => h.name).join(', ')}` : '\nEvery habit is checked off!'
    }`;
  }

  if (parsed.queryKind === 'next_trip') {
    const upcoming = (ctx.travel?.trips || [])
      .filter((tr) => tr.status !== 'completed' && tr.status !== 'inactive' && tr.endDate >= today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
    if (upcoming.length === 0) return 'No upcoming trips planned yet.';
    const next = upcoming[0];
    return `Next trip: ${next.title} (${next.destination}) · ${next.startDate} to ${next.endDate} · Budget ${money(next.budgetTarget)}.`;
  }

  return 'Ask me to log something (like "50rs for Snack") or ask about your balance, spending, pantry, tasks, habits, or next trip.';
}

/**
 * Compact, Vault-FREE snapshot of the active profile's Orbit Hub state used ONLY as
 * local context for the on-device WebGPU neural LLM. Never leaves the device.
 */
export function buildGroundedPromptContext(ctx: OrbisContextData, now = new Date()): string {
  const money = (n: number) => formatMoney(n, ctx.currency);
  const today = todayIso(now);
  const monthKey = today.slice(0, 7);
  const sections: string[] = [`Today: ${today}`, `Currency: ${ctx.currency}`];

  if (ctx.fin) {
    const balances = computeAccountBalances(ctx.fin);
    const totalBal = balances.reduce((s, a) => s + a.balance, 0);
    const monthExp = ctx.fin.transactions
      .filter((t) => !t.deletedAt && t.type === 'expense' && getMonthKey(t.timestamp) === monthKey)
      .reduce((s, t) => s + t.amount, 0);
    const monthInc = ctx.fin.transactions
      .filter((t) => !t.deletedAt && t.type === 'income' && getMonthKey(t.timestamp) === monthKey)
      .reduce((s, t) => s + t.amount, 0);
    const byCat = new Map<string, number>();
    for (const t of ctx.fin.transactions) {
      if (!t.deletedAt && t.type === 'expense' && getMonthKey(t.timestamp) === monthKey) {
        byCat.set(t.category, (byCat.get(t.category) || 0) + t.amount);
      }
    }
    const topCats = Array.from(byCat.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([c, v]) => `${c}: ${money(v)}`)
      .join(', ');

    sections.push(
      `Finances (${monthKey}): Total balance ${money(totalBal)}. Income ${money(monthInc)}. Expenses ${money(monthExp)}.`
    );
    if (balances.length > 0) {
      sections.push(`Accounts: ${balances.slice(0, 8).map((a) => `${a.name}=${money(a.balance)}`).join(', ')}`);
    }
    if (topCats) sections.push(`Top spend categories: ${topCats}`);
  }

  if (ctx.tasks) {
    // STRICT SECURITY RULE: NEVER include encryptedVault or any secrets in LLM context!
    const open = ctx.tasks.tasks.filter((t) => !t.deletedAt && t.status !== 'done');
    const due = open.filter((t) => t.dueDate && t.dueDate <= today);
    const rems = (ctx.tasks.reminders || []).filter((r) => !r.done && r.date >= today).slice(0, 5);
    const needBuy = (ctx.tasks.groceryItems || []).filter((g) => g.stockStatus === 'out_of_stock');
    sections.push(`Open tasks: ${open.length} (${due.length} due/overdue today).`);
    if (due.length > 0) {
      sections.push(`Due tasks: ${due.slice(0, 5).map((t) => t.title).join('; ')}`);
    }
    if (rems.length > 0) {
      sections.push(`Upcoming reminders: ${rems.map((r) => `${r.title} (${r.date})`).join('; ')}`);
    }
    if (needBuy.length > 0) {
      sections.push(`Grocery Need to Buy (${needBuy.length}): ${needBuy.slice(0, 12).map((g) => g.name).join(', ')}`);
    }
  }

  if (ctx.habits) {
    const done = ctx.habits.habits.filter((h) => h.completedDates.includes(today)).length;
    sections.push(`Habits today: ${done}/${ctx.habits.habits.length} done.`);
    const monthRuns = ctx.habits.runs.filter((r) => r.date.startsWith(monthKey));
    if (monthRuns.length > 0) {
      const km = monthRuns.reduce((s, r) => s + r.distanceKm, 0);
      sections.push(`Runs this month: ${monthRuns.length} (${km.toFixed(1)} km).`);
    }
  }

  if (ctx.travel) {
    const next = ctx.travel.trips
      .filter((tr) => tr.status !== 'completed' && tr.status !== 'inactive' && tr.endDate >= today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
    if (next) sections.push(`Next trip: ${next.title} to ${next.destination} (${next.startDate}).`);
  }

  return sections.join('\n');
}
