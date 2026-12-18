import type { CalendarReminder, ReminderCategory, ReminderRepeat } from './types';

export function buildFestivalTemplateCSV(year = new Date().getFullYear()): string {
  const rows = [
    ['title', 'date', 'time', 'repeat', 'category', 'notes'],
    ['New Year Day', `${year}-01-01`, '09:00', 'yearly', 'festival', 'Public holiday'],
    ['Pongal / Makar Sankranti', `${year}-01-14`, '08:00', 'none', 'festival', 'Harvest festival'],
    ['Republic Day', `${year}-01-26`, '09:00', 'yearly', 'festival', 'National holiday'],
    ['Holi', `${year}-03-04`, '09:00', 'none', 'festival', 'Festival of colors'],
    ['Ugadi / Gudi Padwa', `${year}-03-19`, '08:30', 'none', 'festival', 'New Year celebration'],
    ['Independence Day', `${year}-08-15`, '09:00', 'yearly', 'festival', 'National holiday'],
    ['Ganesh Chaturthi', `${year}-09-14`, '08:30', 'none', 'festival', 'Festival celebration'],
    ['Dussehra / Vijayadashami', `${year}-10-20`, '09:00', 'none', 'festival', 'Festival'],
    ['Diwali / Deepavali', `${year}-11-08`, '18:00', 'none', 'festival', 'Festival of lights'],
    ['Christmas', `${year}-12-25`, '09:00', 'yearly', 'festival', 'Holiday'],
  ];
  return rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
}

function escapeCsvCell(val: string): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

const VALID_REPEATS = new Set<ReminderRepeat>(['none', 'daily', 'weekly', 'monthly', 'yearly']);
const VALID_CATEGORIES = new Set<ReminderCategory>([
  'personal',
  'work',
  'birthday',
  'bill',
  'health',
  'festival',
  'other',
]);

export function parseFestivalsCSV(
  csvText: string,
  existingReminders: CalendarReminder[]
): { imported: CalendarReminder[]; skipped: number } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { imported: [], skipped: 0 };

  const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const titleIdx = header.findIndex((h) => h.includes('title') || h.includes('name') || h.includes('festival'));
  const dateIdx = header.findIndex((h) => h.includes('date'));
  const timeIdx = header.findIndex((h) => h.includes('time'));
  const repeatIdx = header.findIndex((h) => h.includes('repeat'));
  const catIdx = header.findIndex((h) => h.includes('cat'));
  const notesIdx = header.findIndex((h) => h.includes('note'));

  const startRow = titleIdx >= 0 && dateIdx >= 0 ? 1 : 0;
  const tCol = titleIdx >= 0 ? titleIdx : 0;
  const dCol = dateIdx >= 0 ? dateIdx : 1;

  const existingKeys = new Set(
    existingReminders.map((r) => `${r.title.trim().toLowerCase()}__${r.date}`)
  );

  const imported: CalendarReminder[] = [];
  let skipped = 0;
  const nowIso = new Date().toISOString();

  for (let i = startRow; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const title = cols[tCol]?.trim();
    const rawDate = cols[dCol]?.trim();
    if (!title || !rawDate || !/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      skipped++;
      continue;
    }

    const dedupeKey = `${title.toLowerCase()}__${rawDate}`;
    if (existingKeys.has(dedupeKey)) {
      skipped++;
      continue;
    }
    existingKeys.add(dedupeKey);

    const rawRepeat = (repeatIdx >= 0 ? cols[repeatIdx] : 'none')?.toLowerCase() as ReminderRepeat;
    const rawCat = (catIdx >= 0 ? cols[catIdx] : 'festival')?.toLowerCase() as ReminderCategory;
    const time = timeIdx >= 0 && /^\d{2}:\d{2}$/.test(cols[timeIdx] || '') ? cols[timeIdx] : '09:00';
    const notes = notesIdx >= 0 ? cols[notesIdx] : undefined;

    const category: ReminderCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : 'festival';
    const repeat: ReminderRepeat = VALID_REPEATS.has(rawRepeat) ? rawRepeat : 'none';

    imported.push({
      id: `rem_fest_${Date.now().toString(36)}_${i}`,
      title,
      date: rawDate,
      time,
      repeat,
      category,
      icon: category === 'festival' ? 'festival' : undefined,
      sourceType: category === 'festival' ? 'festival' : 'manual',
      notes: notes || undefined,
      done: false,
      completedDates: [],
      createdAt: nowIso,
    });
  }

  return { imported, skipped };
}

export function exportRemindersToCSV(reminders: CalendarReminder[]): string {
  const header = ['title', 'date', 'time', 'repeat', 'category', 'sourceType', 'notes'];
  const rows = reminders.map((r) => [
    r.title,
    r.date,
    r.time || '',
    r.repeat,
    r.category,
    r.sourceType || 'manual',
    r.notes || '',
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
