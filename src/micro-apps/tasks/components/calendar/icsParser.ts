import type { ExternalCalendarEvent } from '../../types';

function unfoldIcsLines(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalized.split('\n');
  const unfolded: string[] = [];
  for (const line of rawLines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && unfolded.length > 0) {
      unfolded[unfolded.length - 1] += line.slice(1);
    } else if (line.trim().length > 0) {
      unfolded.push(line);
    }
  }
  return unfolded;
}

function unescapeIcsText(val: string): string {
  return val
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function fmtDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseIcsDateTime(
  value: string,
  params: string
): { date: string; time?: string; allDay: boolean } | null {
  const clean = value.trim();
  const isAllDay = /VALUE=DATE\b/i.test(params) || /^\d{8}$/.test(clean);
  const dMatch = clean.match(/^(\d{4})(\d{2})(\d{2})/);
  if (!dMatch) return null;
  const yr = Number(dMatch[1]);
  const mo = Number(dMatch[2]);
  const dy = Number(dMatch[3]);
  if (isAllDay) {
    return { date: `${dMatch[1]}-${dMatch[2]}-${dMatch[3]}`, allDay: true };
  }
  const tMatch = clean.match(/T(\d{2})(\d{2})(\d{2})?(Z)?/i);
  if (!tMatch) {
    return { date: `${dMatch[1]}-${dMatch[2]}-${dMatch[3]}`, allDay: true };
  }
  const hr = Number(tMatch[1]);
  const mn = Number(tMatch[2]);
  const sc = tMatch[3] ? Number(tMatch[3]) : 0;
  if (tMatch[4]) {
    // Convert UTC timestamp cleanly to user's local timezone
    const dt = new Date(Date.UTC(yr, mo - 1, dy, hr, mn, sc));
    return {
      date: fmtDate(dt),
      time: `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`,
      allDay: false,
    };
  }
  return {
    date: `${dMatch[1]}-${dMatch[2]}-${dMatch[3]}`,
    time: `${pad2(hr)}:${pad2(mn)}`,
    allDay: false,
  };
}

function parseRRule(rule: string): { freq?: string; interval: number; until?: string; count?: number } {
  const parts = rule.split(';');
  const out: { freq?: string; interval: number; until?: string; count?: number } = { interval: 1 };
  for (const p of parts) {
    const [k, v] = p.split('=');
    if (!k || !v) continue;
    const key = k.toUpperCase();
    if (key === 'FREQ') out.freq = v.toUpperCase();
    else if (key === 'INTERVAL') out.interval = Math.max(1, Number(v) || 1);
    else if (key === 'COUNT') out.count = Math.max(1, Number(v) || 1);
    else if (key === 'UNTIL') {
      const parsed = parseIcsDateTime(v, '');
      if (parsed) out.until = parsed.date;
    }
  }
  return out;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return fmtDate(dt);
}

/**
 * Pure RFC 5545 `.ics` parser handling unfolded lines, VEVENT, SUMMARY, LOCATION,
 * all-day / local / UTC Z timestamps, multi-day spans, and basic RRULE expansion.
 */
export function parseIcsEvents(
  rawIcs: string,
  calendarId: string,
  options?: { windowStart?: string; windowEnd?: string; maxEvents?: number }
): ExternalCalendarEvent[] {
  if (!rawIcs || typeof rawIcs !== 'string') return [];
  const now = new Date();
  const winStart = options?.windowStart || `${now.getFullYear() - 1}-01-01`;
  const winEnd = options?.windowEnd || `${now.getFullYear() + 2}-12-31`;
  const maxEvents = options?.maxEvents ?? 500;

  const lines = unfoldIcsLines(rawIcs);
  const events: ExternalCalendarEvent[] = [];
  let current: {
    uid?: string;
    summary?: string;
    location?: string;
    dtStart?: { date: string; time?: string; allDay: boolean };
    dtEnd?: { date: string; time?: string; allDay: boolean };
    rrule?: string;
  } | null = null;

  for (const line of lines) {
    const upper = line.toUpperCase();
    if (upper === 'BEGIN:VEVENT') {
      current = {};
      continue;
    }
    if (upper === 'END:VEVENT') {
      if (current?.dtStart && current.summary) {
        const baseId = current.uid || `${current.dtStart.date}_${current.summary.slice(0, 16)}`;
        // Per RFC 5545, all-day DTEND is exclusive (subtract 1 day for inclusive display)
        let inclusiveEnd: string | undefined;
        if (current.dtEnd) {
          if (current.dtStart.allDay && current.dtEnd.date > current.dtStart.date) {
            const adj = addDays(current.dtEnd.date, -1);
            if (adj > current.dtStart.date) inclusiveEnd = adj;
          } else if (!current.dtStart.allDay && current.dtEnd.date > current.dtStart.date) {
            inclusiveEnd = current.dtEnd.date;
          }
        }

        const pushOcc = (occDate: string, occIdx: number) => {
          if (events.length >= maxEvents) return;
          if (occDate > winEnd) return;
          const spanDays =
            inclusiveEnd && inclusiveEnd > current!.dtStart!.date
              ? Math.round(
                  (new Date(`${inclusiveEnd}T00:00:00`).getTime() -
                    new Date(`${current!.dtStart!.date}T00:00:00`).getTime()) /
                    86400000
                )
              : 0;
          const occEnd = spanDays > 0 ? addDays(occDate, spanDays) : undefined;
          if ((occEnd || occDate) < winStart) return;
          events.push({
            id: `${calendarId}_${baseId}_${occIdx}`,
            calendarId,
            title: current!.summary!,
            date: occDate,
            endDate: occEnd,
            startTime: current!.dtStart!.allDay ? undefined : current!.dtStart!.time,
            endTime:
              current!.dtStart!.allDay || !current!.dtEnd?.time ? undefined : current!.dtEnd.time,
            location: current!.location || undefined,
            allDay: current!.dtStart!.allDay,
          });
        };

        if (current.rrule) {
          const rule = parseRRule(current.rrule);
          const [sy, sm, sd] = current.dtStart.date.split('-').map(Number);
          let cursor = new Date(sy, sm - 1, sd);
          const limitCount = Math.min(rule.count ?? 120, 120);
          for (let occ = 0; occ < limitCount; occ++) {
            const occDate = fmtDate(cursor);
            if (occDate > winEnd) break;
            if (rule.until && occDate > rule.until) break;
            pushOcc(occDate, occ);
            if (rule.freq === 'DAILY') cursor.setDate(cursor.getDate() + rule.interval);
            else if (rule.freq === 'WEEKLY') cursor.setDate(cursor.getDate() + 7 * rule.interval);
            else if (rule.freq === 'MONTHLY') cursor.setMonth(cursor.getMonth() + rule.interval);
            else if (rule.freq === 'YEARLY') cursor.setFullYear(cursor.getFullYear() + rule.interval);
            else break;
          }
        } else {
          pushOcc(current.dtStart.date, 0);
        }
      }
      current = null;
      continue;
    }

    if (!current) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const left = line.slice(0, colonIdx);
    const val = line.slice(colonIdx + 1);
    const semiIdx = left.indexOf(';');
    const prop = (semiIdx >= 0 ? left.slice(0, semiIdx) : left).toUpperCase();
    const params = semiIdx >= 0 ? left.slice(semiIdx + 1) : '';

    if (prop === 'SUMMARY') current.summary = unescapeIcsText(val);
    else if (prop === 'LOCATION') current.location = unescapeIcsText(val);
    else if (prop === 'UID') current.uid = val.trim();
    else if (prop === 'RRULE') current.rrule = val.trim();
    else if (prop === 'DTSTART') current.dtStart = parseIcsDateTime(val, params) || undefined;
    else if (prop === 'DTEND') current.dtEnd = parseIcsDateTime(val, params) || undefined;
  }

  return events.sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || '').localeCompare(b.startTime || ''));
}
