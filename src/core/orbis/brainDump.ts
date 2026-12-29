import { parseSingleClause, extractDateTime, normalizeText, todayIso } from './parser';
import type { OrbisAction, OrbisAliasRule, OrbisHistoryStats } from './types';

function makeDumpId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Splits a messy multi-intent paragraph (commas, semicolons, newlines, periods,
 * "and then", "also") into clean individual clauses without breaking numbers like 1,000.
 */
export function splitBrainDumpClauses(raw: string): string[] {
  const cleaned = raw.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  // Protect thousand-separator commas inside digits (e.g. 2,000 -> 2\u0000000)
  const protectedText = cleaned.replace(/(\d),(?=\d{3}\b)/g, '$1\u0000');

  // Split on newlines, semicolons, sentence periods (not decimals), commas, "also", "and then"
  const rawParts = protectedText
    .split(/(?:\n+|;+|\s*\.\s+(?=[A-Za-z])|,\s+|\s+\band\s+then\b\s+|\s+\balso\b\s+)/i)
    .map((s) => s.replace(/\u0000/g, ',').replace(/^[-•*\d.)\s]+/, '').trim())
    .filter((s) => s.length >= 2);

  // Split "buy milk and onions" into two separate grocery items!
  const expanded: string[] = [];
  for (const part of rawParts) {
    const groceryListMatch = part.match(
      /^(?:buy|need to buy|low on|get|pick up|grocery[:\s]+)\s*(.+)$/i
    );
    if (groceryListMatch && /\s+(?:and|&)\s+/i.test(groceryListMatch[1])) {
      const subItems = groceryListMatch[1]
        .split(/\s+(?:and|&)\s+/i)
        .map((x) => x.trim())
        .filter((x) => x.length >= 2);
      if (subItems.length > 1) {
        const prefix = /^low on\b/i.test(part) ? 'low on ' : 'buy ';
        for (const sub of subItems) expanded.push(`${prefix}${sub}`);
        continue;
      }
    }
    expanded.push(part);
  }
  return expanded;
}

/**
 * Classifies one free-form Brain Dump clause into a typed OrbisAction strictly offline.
 * Never drops a clause silently — falls back to a clean Life Desk Task or Reminder.
 */
export function parseBrainDumpClause(
  clause: string,
  history: OrbisHistoryStats,
  aliases: OrbisAliasRule[] = [],
  now = new Date()
): OrbisAction | null {
  const trimmed = clause.trim();
  if (!trimmed) return null;

  // 1) Try standard deterministic ORBIS parser first (handles spend, income, transfer, run, grocery, reminder, task, habit)
  const parsed = parseSingleClause(trimmed, history, aliases, now);
  if (parsed && parsed.intent === 'action' && parsed.actions.length > 0) {
    return parsed.actions[0];
  }

  const lower = normalizeText(trimmed);

  // 2) Implicit habit matching (e.g. "meditate every morning", "read 20 pages daily")
  const hitHabit = history.habitNames.find((h) => lower.includes(normalizeText(h.name)));
  if (hitHabit) {
    return {
      id: makeDumpId('hab'),
      kind: 'toggle_habit',
      habitId: hitHabit.id,
      habitName: hitHabit.name,
      date: todayIso(now),
      confidence: 0.78,
      reason: `Matched habit "${hitHabit.name}"`,
    };
  }

  // 3) Implicit reminder when clause has a clear time or "call/meet/visit/appointment/pay" + date/day
  const hasDayOrTime =
    /\b(today|tomorrow|tmrw|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next\s+\w+|at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?|\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i.test(
      trimmed
    );
  const { date, time } = extractDateTime(trimmed, now);

  if (
    hasDayOrTime &&
    /\b(call|meet|meeting|visit|doctor|dentist|appointment|leg day|push day|pull day|gym|workout|reminder|check|submit|renew|pay)\b/i.test(
      trimmed
    )
  ) {
    const cleanTitle = trimmed
      .replace(
        /\b(today|tomorrow|tmrw|next\s+\w+|on\s+(?:mon|tue|wed|thu|fri|sat|sun)\w*|at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?|\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/gi,
        ''
      )
      .replace(/\s+/g, ' ')
      .trim();
    return {
      id: makeDumpId('rem'),
      kind: 'add_reminder',
      title: (cleanTitle || trimmed).replace(/^./, (c) => c.toUpperCase()),
      date,
      time,
      confidence: 0.76,
      reason: `Scheduled reminder for ${date}${time ? ` at ${time}` : ''}`,
    };
  }

  // 4) Fallback: create a crisp Task (so user can review/edit/re-type before saving!)
  const taskTitle = trimmed
    .replace(/\b(today|tomorrow|tmrw)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return {
    id: makeDumpId('tsk'),
    kind: 'add_task',
    title: (taskTitle || trimmed).replace(/^./, (c) => c.toUpperCase()),
    dueDate: hasDayOrTime ? date : undefined,
    priority: /\burgent|asap|important\b/i.test(trimmed) ? 'high' : 'medium',
    workspace: /\bwork|office|client|meeting|email|report\b/i.test(trimmed) ? 'work' : 'personal',
    confidence: 0.65,
    reason: hasDayOrTime ? `Task due ${date}` : 'Life Desk Task',
  };
}

/**
 * Main offline Brain Dump entry point: splits paragraph into reviewable typed action items.
 * Zero network calls, zero Vault data exposure, nothing saved until user confirms!
 */
export function parseBrainDump(
  raw: string,
  history: OrbisHistoryStats,
  aliases: OrbisAliasRule[] = [],
  now = new Date()
): OrbisAction[] {
  const clauses = splitBrainDumpClauses(raw);
  const actions: OrbisAction[] = [];
  for (const clause of clauses) {
    const a = parseBrainDumpClause(clause, history, aliases, now);
    if (a) actions.push(a);
  }
  return actions;
}

/** Quick heuristic to suggest switching to Brain Dump when user types a messy multi-clause note */
export function looksLikeBrainDump(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 18) return false;
  const clauses = splitBrainDumpClauses(trimmed);
  return clauses.length >= 2;
}
