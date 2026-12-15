import type { Transaction, TransactionType } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Format a Date into exact template format: "Apr 30, 2025 2:03 PM"
 */
export function formatDisplayTime(date: Date): string {
  const mon = MONTHS[date.getMonth()];
  const day = String(date.getDate()).padStart(2, '0');
  const year = date.getFullYear();
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${mon} ${day}, ${year} ${hours}:${minutes} ${ampm}`;
}

/**
 * Parse template date string like "Apr 30, 2025 2:03 PM" into a valid Date
 */
export function parseDisplayTime(raw: string): Date {
  const cleaned = raw.trim();
  const match = cleaned.match(/^([A-Za-z]{3})\s+(\d{1,2}),\s+(\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match) {
    const [, monStr, dayStr, yearStr, hourStr, minStr, ampm] = match;
    const monthIdx = MONTHS.findIndex((m) => m.toLowerCase() === monStr.toLowerCase());
    if (monthIdx !== -1) {
      let hour = parseInt(hourStr, 10);
      const min = parseInt(minStr, 10);
      if (ampm.toUpperCase() === 'PM' && hour < 12) hour += 12;
      if (ampm.toUpperCase() === 'AM' && hour === 12) hour = 0;
      return new Date(parseInt(yearStr, 10), monthIdx, parseInt(dayStr, 10), hour, min, 0, 0);
    }
  }
  const fallback = new Date(cleaned);
  return Number.isNaN(fallback.getTime()) ? new Date() : fallback;
}

/**
 * RFC-4180 compliant CSV parser that properly handles quoted multiline fields
 * (e.g., notes with embedded newlines like "DAILY SPENDS\n\n&\n\nRent").
 */
export function parseCSVRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  // Strip UTF-8 BOM if present
  if (text.charCodeAt(0) === 0xfeff) {
    i = 1;
  }

  while (i < text.length) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += ch;
      i++;
    } else {
      if (ch === '"') {
        inQuotes = true;
        i++;
      } else if (ch === ',') {
        row.push(field);
        field = '';
        i++;
      } else if (ch === '\r') {
        if (text[i + 1] === '\n') i++;
        row.push(field);
        if (row.some((c) => c.trim().length > 0)) rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n') {
        row.push(field);
        if (row.some((c) => c.trim().length > 0)) rows.push(row);
        row = [];
        field = '';
        i++;
      } else {
        field += ch;
        i++;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.trim().length > 0)) rows.push(row);
  }

  return rows;
}

/**
 * Deterministic hash ID for imported CSV rows so re-importing the same CSV
 * deduplicates cleanly without creating duplicate transactions.
 */
function deterministicId(seed: string, index: number): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `csv_${(hash >>> 0).toString(36)}_${index}`;
}

export function parseFinanceCSV(csvText: string): Transaction[] {
  const rows = parseCSVRows(csvText);
  if (rows.length < 2) return [];

  const header = rows[0].map((h) => h.trim().toUpperCase());
  const idxTime = header.indexOf('TIME');
  const idxType = header.indexOf('TYPE');
  const idxAmount = header.indexOf('AMOUNT');
  const idxCategory = header.indexOf('CATEGORY');
  const idxAccount = header.indexOf('ACCOUNT');
  const idxNotes = header.findIndex((h) => h.startsWith('NOTES'));

  if (idxTime === -1 || idxType === -1 || idxAmount === -1) {
    throw new Error('CSV header does not match expected columns: TIME, TYPE, AMOUNT, CATEGORY, ACCOUNT, NOTES');
  }

  const nowIso = new Date().toISOString();
  const transactions: Transaction[] = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const rawTime = (r[idxTime] ?? '').trim();
    const rawType = (r[idxType] ?? '').trim();
    const rawAmount = (r[idxAmount] ?? '0').replace(/,/g, '').trim();
    const rawCategory = (r[idxCategory] ?? '').trim();
    const rawAccount = (r[idxAccount] ?? '').trim();
    const rawNotes = (r[idxNotes] ?? '').trim();

    if (!rawTime && !rawAmount) continue;

    let type: TransactionType = 'expense';
    const lowerType = rawType.toLowerCase();
    if (lowerType.includes('income') || lowerType.startsWith('(+)')) {
      type = 'income';
    } else if (lowerType.includes('transfer') || lowerType.startsWith('(*)')) {
      type = 'transfer';
    } else {
      type = 'expense';
    }

    const amount = parseFloat(rawAmount);
    if (Number.isNaN(amount)) continue;

    let account = rawAccount;
    let toAccount: string | undefined;
    if (type === 'transfer' && rawAccount.includes('->')) {
      const [from, to] = rawAccount.split('->');
      account = from.trim();
      toAccount = to.trim();
    }

    const parsedDate = parseDisplayTime(rawTime);
    const category = type === 'transfer' ? 'Transfer' : rawCategory === '-' || !rawCategory ? 'Others' : rawCategory;

    const idSeed = `${rawTime}|${rawType}|${amount.toFixed(2)}|${rawCategory}|${rawAccount}|${rawNotes}`;

    transactions.push({
      id: deterministicId(idSeed, i),
      timestamp: parsedDate.toISOString(),
      displayTime: rawTime || formatDisplayTime(parsedDate),
      type,
      amount: Math.abs(amount),
      category,
      account,
      toAccount,
      notes: rawNotes,
      updatedAt: nowIso,
    });
  }

  return transactions;
}

function escapeCSVField(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Export transactions back into the standard Orbit Hub CSV template format
 */
export function exportFinanceCSV(transactions: Transaction[]): string {
  const active = transactions
    .filter((t) => !t.deletedAt)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  const lines: string[] = ['"TIME","TYPE","AMOUNT","CATEGORY","ACCOUNT","NOTES"'];

  for (const t of active) {
    const typeLabel =
      t.type === 'income' ? '(+) Income' : t.type === 'transfer' ? '(*) Transfer' : '(-) Expense';
    const categoryLabel = t.type === 'transfer' ? '  -  ' : t.category;
    const accountLabel = t.type === 'transfer' && t.toAccount ? `${t.account}->${t.toAccount}` : t.account;
    const timeLabel = t.displayTime || formatDisplayTime(new Date(t.timestamp));

    lines.push(
      [
        escapeCSVField(timeLabel),
        escapeCSVField(typeLabel),
        escapeCSVField(t.amount.toFixed(2)),
        escapeCSVField(categoryLabel),
        escapeCSVField(accountLabel),
        escapeCSVField(t.notes || ''),
      ].join(',')
    );
  }

  return lines.join('\r\n');
}
