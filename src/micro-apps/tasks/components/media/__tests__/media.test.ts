import { describe, expect, it } from 'vitest';
import { SYNCED_PREF_KEYS } from '../../../../../core/db';
import { countModulePayloadRecords } from '../../../../../core/firebaseSync';
import { formatRelativeTime, isUserOnline, ONLINE_WINDOW_MS } from '../../../../../core/presence';
import { mergeTasksDatabases } from '../../../store';
import type { TasksDatabase, WatchlistItem } from '../../../types';
import { getItemQuotes } from '../MediaQuotesReview';
import { mapOpenLibraryDocs } from '../mediaApi';
import {
  bookMetrics,
  dateRangeLabel,
  dateSpanDays,
  matchesTimeline,
  movieMetrics,
  packCupboardTiers,
  sortMediaItems,
} from '../mediaMeta';

const makeBook = (overrides: Partial<WatchlistItem> = {}): WatchlistItem => ({
  id: 'b1',
  title: 'Ponniyin Selvan',
  kind: 'book',
  platform: 'Physical',
  status: 'completed',
  pages: 468,
  pagesRead: 468,
  rating: 4.5,
  startDate: '2026-12-01',
  completedDate: '2026-12-10',
  records: [{ id: 'r1', date: '2026-12-10', type: 'Finished', note: 'Volume 1 complete.' }],
  updatedAt: '2026-12-10T10:00:00.000Z',
  ...overrides,
});

describe('Media & Journal Cupboard (v3.56.0)', () => {
  it('scales book and movie spine dimensions proportionally by pages and watch hours', () => {
    const slim = bookMetrics(150);
    const epic = bookMetrics(1008);
    expect(epic.spineW).toBeGreaterThan(slim.spineW);
    expect(epic.spineH).toBeGreaterThan(slim.spineH);

    const shortFilm = movieMetrics(2.0);
    const seriesBox = movieMetrics(49.0);
    expect(seriesBox.spineW).toBeGreaterThan(shortFilm.spineW);
    expect(seriesBox.spineH).toBeGreaterThan(shortFilm.spineH);
  });

  it('computes start/complete date spans and ranges accurately', () => {
    expect(dateSpanDays('2026-12-01', '2026-12-01', '2026-12-22')).toBe('Same day');
    expect(dateSpanDays('2026-12-01', '2026-12-08', '2026-12-22')).toBe('8d');
    expect(dateSpanDays('2026-12-19', undefined, '2026-12-22')).toBe('Day 4');
    expect(dateRangeLabel(makeBook())).toBe('2026-12-01 → 2026-12-10');
    expect(dateRangeLabel(makeBook({ completedDate: undefined }))).toBe('Started 2026-12-01');
  });

  it('filters by timeline using completedDate, startDate, or legacy watchedDate', () => {
    const dec = makeBook({ startDate: '2026-11-28', completedDate: '2026-12-05' });
    const old = makeBook({ id: 'b2', startDate: '2023-02-01', completedDate: '2023-02-10' });
    expect(matchesTimeline(dec, 'all')).toBe(true);
    expect(matchesTimeline(dec, 'm:2026-12')).toBe(true);
    expect(matchesTimeline(dec, 'y:2026')).toBe(true);
    expect(matchesTimeline(old, 'older:2024')).toBe(true);
    expect(matchesTimeline(old, 'y:2026')).toBe(false);
  });

  it('sorts custom shelf order and packs cupboard tiers within row width', () => {
    const items = [
      makeBook({ id: 'a', title: 'A', pages: 400, shelfOrder: 1 }),
      makeBook({ id: 'b', title: 'B', pages: 600, shelfOrder: 0 }),
    ];
    expect(sortMediaItems(items, 'custom').map((x) => x.id)).toEqual(['b', 'a']);
    const tiers = packCupboardTiers(items, 120, 'covers', null);
    expect(tiers.length).toBe(2);
    const spineTiers = packCupboardTiers(items, 300, 'cupboard', null);
    expect(spineTiers.length).toBe(1);
  });

  it('maps Open Library docs including cover URLs and fallback page counts', () => {
    const hits = mapOpenLibraryDocs(
      [
        {
          key: '/works/OL1W',
          title: 'Ponniyin Selvan',
          author_name: ['Kalki'],
          first_publish_year: 1950,
          cover_i: 6690539,
        },
      ],
      'tam'
    );
    expect(hits).toEqual([
      {
        uid: 'ol_/works/OL1W',
        kind: 'book',
        title: 'Ponniyin Selvan',
        creator: 'Kalki',
        year: '1950',
        sizeVal: 280,
        coverUrl: 'https://covers.openlibrary.org/b/id/6690539-M.jpg',
        isbn: undefined,
        language: 'tam',
        link: 'https://openlibrary.org/works/OL1W',
      },
    ]);
  });

  it('preserves book fields, start/complete dates, and captured records during CRDT sync merge', () => {
    const localDb: TasksDatabase = {
      version: 1,
      tasks: [],
      watchlist: [
        makeBook({
          id: 'b_local',
          title: 'Atomic Habits',
          updatedAt: '2026-12-22T12:00:00.000Z',
        }),
      ],
      updatedAt: '2026-12-22T12:00:00.000Z',
    };
    const remoteDb: TasksDatabase = {
      version: 1,
      tasks: [],
      watchlist: [
        makeBook({
          id: 'm_remote',
          kind: 'movie',
          title: 'Interstellar',
          hours: 2.8,
          pages: undefined,
          updatedAt: '2026-12-22T11:00:00.000Z',
        }),
      ],
      updatedAt: '2026-12-22T11:00:00.000Z',
    };

    const merged = mergeTasksDatabases(localDb, remoteDb);
    expect(merged.watchlist?.length).toBe(2);
    const localBook = merged.watchlist?.find((x) => x.id === 'b_local');
    expect(localBook?.startDate).toBe('2026-12-01');
    expect(localBook?.completedDate).toBe('2026-12-10');
    expect(localBook?.records?.[0].type).toBe('Finished');
  });

  it('counts watchlist books, journalEntries, goals, notes, and checklists so cloud deltas are never dropped as empty', () => {
    expect(countModulePayloadRecords({ tasks: [], watchlist: [makeBook()] })).toBe(1);
    expect(countModulePayloadRecords({ tasks: [], journalEntries: [{ date: '2026-12-23' }] })).toBe(1);
    expect(countModulePayloadRecords({ tasks: [], goals: [{ id: 'g1' }] })).toBe(1);
    expect(countModulePayloadRecords({ tasks: [], notePages: [{ id: 'n1' }] })).toBe(1);
    expect(countModulePayloadRecords({ tasks: [], reusableChecklists: [{ id: 'c1' }] })).toBe(1);
    expect(countModulePayloadRecords({ tasks: [], wishlistItems: [{ id: 'w1' }] })).toBe(1);
    expect(countModulePayloadRecords({ tasks: [], calendarImages: { '2026-12-23': 'data:image/jpeg;base64,a' } })).toBe(1);
    expect(countModulePayloadRecords({ tasks: [], encryptedVault: { cipher: 'abc' } })).toBe(1);
    expect(countModulePayloadRecords({ tasks: [] })).toBe(0);

    // Web payload with ONLY books + newer timestamp must preserve Desktop tasks AND pull Web books
    const desktopWithTask: TasksDatabase = {
      version: 1,
      tasks: [
        {
          id: 't1',
          title: 'Desktop task',
          workspace: 'personal',
          status: 'todo',
          priority: 'medium',
          tags: [],
          subtasks: [],
          createdAt: '2026-12-22T09:00:00.000Z',
          updatedAt: '2026-12-22T09:00:00.000Z',
        },
      ],
      updatedAt: '2026-12-22T09:00:00.000Z',
    };
    const webWithBookOnly: TasksDatabase = {
      version: 1,
      tasks: [],
      watchlist: [makeBook({ id: 'b_web', title: 'Sapiens', updatedAt: '2026-12-23T08:00:00.000Z' })],
      updatedAt: '2026-12-23T08:00:00.000Z',
    };
    const merged = mergeTasksDatabases(desktopWithTask, webWithBookOnly);
    expect(merged.tasks.map((t) => t.id)).toEqual(['t1']);
    expect(merged.watchlist?.map((w) => w.id)).toEqual(['b_web']);
  });

  it('reads multi-quotes with legacy quote fallback, checks presence window, and syncs weather prefs', () => {
    expect(getItemQuotes(makeBook({ quote: 'Single line' }))).toEqual(['Single line']);
    expect(getItemQuotes(makeBook({ quote: 'Old', quotes: ['First', 'Second'] }))).toEqual(['First', 'Second']);
    expect(SYNCED_PREF_KEYS).toContain('orbitWeatherLocation_v1');
    expect(SYNCED_PREF_KEYS).toContain('orbitWeatherUnit_v1');
    expect(SYNCED_PREF_KEYS).toContain('orbit_cupboard_align');

    const now = 1_700_000_000_000;
    const onlineRec = {
      uid: 'u1', displayName: 'Vignesh', email: 'v@test.com', device: 'Desktop' as const,
      platform: 'Windows', appVersion: '3.58.0', currentModule: 'hub',
      lastSeenAt: new Date(now - 60_000).toISOString(), lastSeenMs: now - 60_000,
    };
    expect(isUserOnline(onlineRec, now)).toBe(true);
    expect(isUserOnline({ ...onlineRec, lastSeenMs: now - ONLINE_WINDOW_MS - 5000 }, now)).toBe(false);
    expect(formatRelativeTime(now - 120_000, now)).toBe('2m ago');
  });
});
