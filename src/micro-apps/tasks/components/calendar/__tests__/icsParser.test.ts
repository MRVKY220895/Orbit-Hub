import { describe, expect, it } from 'vitest';
import { parseIcsEvents } from '../icsParser';

describe('parseIcsEvents RFC 5545 parser', () => {
  it('parses all-day events, folded lines, escaped chars, and exclusive DTEND', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:ev-1',
      'DTSTART;VALUE=DATE:20261224',
      'DTEND;VALUE=DATE:20261226',
      'SUMMARY:Year-end Holiday\\, Team',
      ' folded note',
      'LOCATION:Chennai\\; Office',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const events = parseIcsEvents(ics, 'cal1', {
      windowStart: '2026-12-01',
      windowEnd: '2026-12-31',
    });
    expect(events).toHaveLength(1);
    expect(events[0].title).toBe('Year-end Holiday, Teamfolded note');
    expect(events[0].location).toBe('Chennai; Office');
    expect(events[0].date).toBe('2026-12-24');
    expect(events[0].endDate).toBe('2026-12-25'); // exclusive DTEND adjusted -1 day
    expect(events[0].allDay).toBe(true);
  });

  it('expands weekly RRULE within requested window', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'UID:standup',
      'DTSTART:20261201T093000',
      'DTEND:20261201T100000',
      'SUMMARY:Weekly Sync',
      'RRULE:FREQ=WEEKLY;COUNT=3',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n');

    const events = parseIcsEvents(ics, 'work', {
      windowStart: '2026-12-01',
      windowEnd: '2026-12-31',
    });
    expect(events.map((e) => e.date)).toEqual(['2026-12-01', '2026-12-08', '2026-12-15']);
    expect(events[0].startTime).toBe('09:30');
    expect(events[0].endTime).toBe('10:00');
  });

  it('handles malformed input without crashing', () => {
    expect(parseIcsEvents('NOT A CALENDAR', 'c1')).toEqual([]);
    expect(parseIcsEvents('', 'c1')).toEqual([]);
  });
});
