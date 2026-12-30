import { fetchWithTimeout } from '../../../../core/http';
import type { WatchlistItem } from '../../types';

// SECURITY: Never bundle third-party private API keys via VITE_* env vars into public client JS.
// Users provide optional personal keys stored locally on-device (or deploy a server proxy later).
const TMDB_KEY_STORAGE = 'orbit_tmdb_api_key';
const BIGBOOK_KEY_STORAGE = 'orbit_bigbook_api_key';

const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w500';
const TMDB_BACKDROP_BASE = 'https://image.tmdb.org/t/p/w780';
const OL_COVER_BASE = 'https://covers.openlibrary.org/b/id/';

const BIGBOOK_CACHE_PREFIX = 'orbit_bigbook_cache_';
const BIGBOOK_QUOTA_STORAGE = 'orbit_bigbook_quota_left';
const BIGBOOK_QUOTA_DATE_STORAGE = 'orbit_bigbook_quota_date';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export const BIGBOOK_UNAVAILABLE_MSG =
  'Big Book API is currently unavailable (daily quota exceeded or no local key set). Try Open Library (free, no key needed).';

function todayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface MediaSearchHit {
  uid: string;
  kind: WatchlistItem['kind'];
  title: string;
  creator: string;
  year: string;
  sizeVal: number;
  coverUrl: string;
  backdropUrl?: string;
  overview?: string;
  isbn?: string;
  language?: string;
  tmdbId?: number;
  tmdbRating?: number;
  link?: string;
}

export function getSavedBigBookKey(): string {
  try {
    return (localStorage.getItem(BIGBOOK_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function saveBigBookKey(key: string): void {
  try {
    const clean = key.trim();
    if (clean) localStorage.setItem(BIGBOOK_KEY_STORAGE, clean);
    else localStorage.removeItem(BIGBOOK_KEY_STORAGE);
  } catch {
    // Ignore storage errors
  }
}

export function hasBigBookKey(): boolean {
  return Boolean(getSavedBigBookKey());
}

export function getSavedTmdbKey(): string {
  try {
    return (localStorage.getItem(TMDB_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function hasEnvTmdbKey(): boolean {
  return false;
}

export function saveTmdbKey(key: string): void {
  try {
    const clean = key.trim();
    if (clean) localStorage.setItem(TMDB_KEY_STORAGE, clean);
    else localStorage.removeItem(TMDB_KEY_STORAGE);
  } catch {
    // Ignore storage errors
  }
}

export function getBigBookQuotaLeft(): string {
  try {
    const savedDate = localStorage.getItem(BIGBOOK_QUOTA_DATE_STORAGE);
    if (savedDate !== todayDateKey()) {
      localStorage.removeItem(BIGBOOK_QUOTA_STORAGE);
      return '';
    }
    return localStorage.getItem(BIGBOOK_QUOTA_STORAGE) || '';
  } catch {
    return '';
  }
}

export function isBigBookQuotaExhausted(): boolean {
  const q = getBigBookQuotaLeft();
  return q !== '' && Number(q) <= 0;
}

function recordBigBookQuota(quotaVal: string): void {
  try {
    localStorage.setItem(BIGBOOK_QUOTA_DATE_STORAGE, todayDateKey());
    localStorage.setItem(BIGBOOK_QUOTA_STORAGE, quotaVal);
  } catch {
    // ignore
  }
}

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  number_of_pages_median?: number;
  cover_i?: number;
  isbn?: string[];
}

export function mapOpenLibraryDocs(docs: OpenLibraryDoc[], lang?: string): MediaSearchHit[] {
  return docs.map((d, idx) => ({
    uid: `ol_${d.key || idx}`,
    kind: 'book',
    title: d.title || 'Untitled',
    creator: d.author_name?.[0] || 'Unknown',
    year: d.first_publish_year ? String(d.first_publish_year) : '',
    sizeVal: d.number_of_pages_median || 280,
    coverUrl: d.cover_i ? `${OL_COVER_BASE}${d.cover_i}-M.jpg` : '',
    isbn: d.isbn?.[0],
    language: lang || undefined,
    link: d.key ? `https://openlibrary.org${d.key}` : undefined,
  }));
}

export async function searchOpenLibrary(query: string, lang = ''): Promise<MediaSearchHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const fields = 'key,title,author_name,first_publish_year,number_of_pages_median,cover_i,isbn';
  const langParam = lang ? `&language=${encodeURIComponent(lang)}` : '';
  const res = await fetchWithTimeout(
    `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}${langParam}&fields=${fields}&limit=10`,
    { timeoutMs: 10000, retries: 1 }
  );
  if (!res.ok) throw new Error(`Open Library returned HTTP ${res.status}`);
  const data = (await res.json()) as { docs?: OpenLibraryDoc[] };
  let docs = data.docs || [];
  // Many regional editions omit the language tag — auto-retry untagged
  if (docs.length === 0 && lang) {
    const res2 = await fetchWithTimeout(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&fields=${fields}&limit=10`,
      { timeoutMs: 10000 }
    );
    if (res2.ok) {
      const data2 = (await res2.json()) as { docs?: OpenLibraryDoc[] };
      docs = data2.docs || [];
    }
  }
  return mapOpenLibraryDocs(docs, lang);
}

interface BigBookEntry {
  id?: number;
  title?: string;
  image?: string;
  authors?: Array<{ name?: string }>;
}

export async function searchBigBookApi(query: string): Promise<MediaSearchHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const bbKey = getSavedBigBookKey();
  if (!bbKey) {
    throw new Error('Big Book API key not set on this device.');
  }

  const cacheKey = `${BIGBOOK_CACHE_PREFIX}${q.toLowerCase()}`;
  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { ts: number; hits: MediaSearchHit[] };
      if (Date.now() - parsed.ts < CACHE_TTL_MS && Array.isArray(parsed.hits)) {
        return parsed.hits;
      }
    }
  } catch {
    // Proceed to network fetch
  }

  if (isBigBookQuotaExhausted()) {
    throw new Error(BIGBOOK_UNAVAILABLE_MSG);
  }

  const res = await fetchWithTimeout(
    `https://api.bigbookapi.com/search-books?query=${encodeURIComponent(q)}&number=8`,
    { headers: { 'x-api-key': bbKey }, timeoutMs: 10000 }
  );
  const quota = res.headers.get('X-API-Quota-Left');
  if (quota) recordBigBookQuota(quota);
  if (res.status === 402 || res.status === 429) {
    recordBigBookQuota('0');
    throw new Error(BIGBOOK_UNAVAILABLE_MSG);
  }
  if (!res.ok) {
    throw new Error(
      res.status === 401
        ? 'Big Book API is currently unavailable.'
        : `Big Book API is currently unavailable (HTTP ${res.status}).`
    );
  }
  const data = (await res.json()) as { books?: Array<BigBookEntry | BigBookEntry[]> };
  const hits: MediaSearchHit[] = (data.books || []).map((group, idx) => {
    const b = Array.isArray(group) ? group[0] : group;
    return {
      uid: `bb_${b?.id || idx}`,
      kind: 'book',
      title: b?.title || 'Untitled',
      creator: b?.authors?.[0]?.name || 'Unknown',
      year: '',
      sizeVal: 300,
      coverUrl: b?.image || '',
      language: 'eng',
      link: b?.id ? `https://bigbookapi.com/` : undefined,
    };
  });
  try {
    localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), hits }));
  } catch {
    // ignore
  }
  return hits;
}

export interface CombinedBookSearchResult {
  hits: MediaSearchHit[];
  sourcesUsed: string[];
  warning?: string;
}

/**
 * Automatically searches ALL configured book providers in parallel
 * (Open Library + Big Book API when key & quota are available),
 * deduplicates by normalized title + creator, and ranks hits with covers first.
 */
export async function searchAllBooks(query: string, lang = ''): Promise<CombinedBookSearchResult> {
  const q = query.trim();
  if (q.length < 2) return { hits: [], sourcesUsed: [] };

  const shouldTryBigBook = hasBigBookKey() && !isBigBookQuotaExhausted() && (!lang || lang === 'eng');
  const tasks: Array<Promise<{ source: string; hits: MediaSearchHit[] }>> = [
    searchOpenLibrary(q, lang).then((hits) => ({ source: 'Open Library', hits })),
  ];
  if (shouldTryBigBook) {
    tasks.push(searchBigBookApi(q).then((hits) => ({ source: 'Big Book', hits })));
  }

  const settled = await Promise.allSettled(tasks);
  const sourcesUsed: string[] = [];
  const merged: MediaSearchHit[] = [];
  const byKey = new Map<string, number>();
  let warning: string | undefined;

  for (const r of settled) {
    if (r.status === 'fulfilled') {
      if (r.value.hits.length > 0) sourcesUsed.push(r.value.source);
      for (const h of r.value.hits) {
        const key = `${h.title.toLowerCase().replace(/[^a-z0-9\u0b80-\u0bff\u0900-\u097f]+/g, '')}__${(h.creator || '').toLowerCase().split(' ')[0] || ''}`;
        const existingIdx = byKey.get(key);
        if (existingIdx !== undefined) {
          const prev = merged[existingIdx];
          // Prefer entry that has a real cover image & metadata
          if (!prev.coverUrl && h.coverUrl) {
            merged[existingIdx] = { ...prev, coverUrl: h.coverUrl, year: prev.year || h.year };
          }
          continue;
        }
        byKey.set(key, merged.length);
        merged.push(h);
      }
    } else if (!warning) {
      warning = r.reason instanceof Error ? r.reason.message : undefined;
    }
  }

  merged.sort((a, b) => Number(Boolean(b.coverUrl)) - Number(Boolean(a.coverUrl)));
  return { hits: merged.slice(0, 14), sourcesUsed, warning: merged.length === 0 ? warning : undefined };
}

interface TmdbResult {
  id: number;
  media_type: 'movie' | 'tv' | 'person';
  title?: string;
  name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
}

export async function searchTmdbMulti(query: string, keyOverride?: string): Promise<MediaSearchHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const apiKey = (keyOverride || getSavedTmdbKey()).trim();
  if (!apiKey) {
    throw new Error('Enter your free TMDB v3 API key above (saved locally on this device only).');
  }
  const res = await fetchWithTimeout(
    `https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(apiKey)}&query=${encodeURIComponent(q)}&include_adult=false`,
    { timeoutMs: 10000, retries: 1 }
  );
  if (!res.ok) throw new Error(`TMDB returned HTTP ${res.status}`);
  const data = (await res.json()) as { results?: TmdbResult[] };
  return (data.results || [])
    .filter((r) => r.media_type === 'movie' || r.media_type === 'tv')
    .slice(0, 10)
    .map((r) => {
      const isTv = r.media_type === 'tv';
      return {
        uid: `tmdb_${r.media_type}_${r.id}`,
        kind: isTv ? 'series' : 'movie',
        title: r.title || r.name || 'Untitled',
        creator: isTv ? 'Series' : 'Movie',
        year: (r.release_date || r.first_air_date || '').slice(0, 4),
        sizeVal: isTv ? 10 : 2.3,
        coverUrl: r.poster_path ? `${TMDB_POSTER_BASE}${r.poster_path}` : '',
        backdropUrl: r.backdrop_path ? `${TMDB_BACKDROP_BASE}${r.backdrop_path}` : undefined,
        overview: r.overview || undefined,
        tmdbId: r.id,
        tmdbRating: r.vote_average ? Math.round(r.vote_average * 10) / 10 : undefined,
        link: `https://www.themoviedb.org/${isTv ? 'tv' : 'movie'}/${r.id}`,
      };
    });
}

export async function fetchTmdbRuntimeHours(
  tmdbId: number,
  isTv: boolean,
  keyOverride?: string
): Promise<number | null> {
  const apiKey = (keyOverride || getSavedTmdbKey()).trim();
  if (!apiKey || !tmdbId) return null;
  try {
    const res = await fetchWithTimeout(
      `https://api.themoviedb.org/3/${isTv ? 'tv' : 'movie'}/${tmdbId}?api_key=${encodeURIComponent(apiKey)}`,
      { timeoutMs: 8000 }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      runtime?: number;
      number_of_episodes?: number;
      episode_run_time?: number[];
    };
    if (!isTv && typeof data.runtime === 'number' && data.runtime > 0) {
      return Math.round((data.runtime / 60) * 10) / 10;
    }
    if (isTv && typeof data.number_of_episodes === 'number' && data.number_of_episodes > 0) {
      const epMin = data.episode_run_time?.[0] || 45;
      return Math.round(((data.number_of_episodes * epMin) / 60) * 10) / 10;
    }
    return null;
  } catch {
    return null;
  }
}
