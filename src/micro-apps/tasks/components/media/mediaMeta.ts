import type { MediaRecordEntry, MediaRecordType, WatchlistItem } from '../../types';

export type MediaTabId = 'dashboard' | 'shelf' | 'books' | 'movies' | 'search' | 'journal' | 'share' | 'courses';
export type MediaSortKey = 'custom' | 'recent' | 'size' | 'rating' | 'title';
export type MediaDisplayMode = 'cupboard' | 'covers';
export type ShareFormat = 'single' | 'shelfie' | 'top4' | 'journal';
export type ShareRatio = '916' | '45' | '11';
export type ShareThemeId = 'obsidian' | 'emerald' | 'crimson' | 'walnut' | 'linen';

export interface ShareThemeSpec {
  id: ShareThemeId;
  name: string;
  dot: string;
  cardClass: string;
  bgStops: [string, string, string];
  textColor: string;
  mutedColor: string;
  borderColor: string;
  accentColor: string;
  isLightCard?: boolean;
}

export const SHARE_THEMES: ShareThemeSpec[] = [
  {
    id: 'obsidian',
    name: 'Obsidian',
    dot: 'linear-gradient(135deg,#1E293B,#0B0D12)',
    cardClass: 'dark-surface border-emerald-500/30',
    bgStops: ['#151A28', '#0B0D12', '#070A0F'],
    textColor: '#F8FAFC',
    mutedColor: '#94A3B8',
    borderColor: 'rgba(16,185,129,0.28)',
    accentColor: '#34D399',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    dot: 'linear-gradient(135deg,#10B981,#064E3B)',
    cardClass: 'dark-surface border-emerald-400/40',
    bgStops: ['#071A17', '#0B1218', '#05080D'],
    textColor: '#ECFDF5',
    mutedColor: '#99F6E4',
    borderColor: 'rgba(16,185,129,0.42)',
    accentColor: '#6EE7B7',
  },
  {
    id: 'crimson',
    name: 'Crimson',
    dot: 'linear-gradient(135deg,#F43F5E,#3F0D1E)',
    cardClass: 'dark-surface border-rose-500/35',
    bgStops: ['#240C16', '#120B14', '#08060A'],
    textColor: '#FDF2F8',
    mutedColor: '#FDA4AF',
    borderColor: 'rgba(244,63,94,0.34)',
    accentColor: '#FB7185',
  },
  {
    id: 'walnut',
    name: 'Walnut',
    dot: 'linear-gradient(135deg,#92400E,#29150A)',
    cardClass: 'dark-surface border-amber-500/30',
    bgStops: ['#2D221B', '#1B130E', '#120C09'],
    textColor: '#FDF6EE',
    mutedColor: '#D6B89A',
    borderColor: 'rgba(217,170,120,0.30)',
    accentColor: '#FBBF24',
  },
  {
    id: 'linen',
    name: 'Linen',
    dot: 'linear-gradient(135deg,#FAF6EF,#D6C7B2)',
    cardClass: 'border-stone-400/40',
    bgStops: ['#FAF6EF', '#F3ECE0', '#EDE5D8'],
    textColor: '#1C1917',
    mutedColor: '#57534E',
    borderColor: 'rgba(28,25,23,0.16)',
    accentColor: '#047857',
    isLightCard: true,
  },
];

export const SPINE_PALETTE = [
  '#1E3A5F',
  '#047857',
  '#92400E',
  '#5B21B6',
  '#991B1B',
  '#0E7490',
  '#1D4ED8',
  '#334155',
  '#4D7C0F',
];

export const BOOK_LANGUAGES: Array<[string, string]> = [
  ['', 'All Languages'],
  ['tam', 'தமிழ் (Tamil)'],
  ['eng', 'English'],
  ['hin', 'हिन्दी (Hindi)'],
  ['mal', 'മലയാളം'],
  ['tel', 'తెలుగు'],
  ['kan', 'ಕನ್ನಡ'],
  ['jpn', '日本語'],
];

export function todayIsoLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function isBookItem(item: WatchlistItem): boolean {
  return item.kind === 'book';
}

export function itemSpineColor(item: WatchlistItem): string {
  if (item.spineColor) return item.spineColor;
  let hash = 0;
  for (let i = 0; i < item.title.length; i++) {
    hash = (hash * 31 + item.title.charCodeAt(i)) | 0;
  }
  return SPINE_PALETTE[Math.abs(hash) % SPINE_PALETTE.length];
}

export function itemDefaultHours(item: WatchlistItem): number {
  if (typeof item.hours === 'number' && item.hours > 0) return item.hours;
  if (item.kind === 'series') return Math.max(4, (item.season || 1) * (item.episode || 8) * 0.75);
  if (item.kind === 'anime') return Math.max(4, (item.episode || 12) * 0.4);
  if (item.kind === 'documentary') return 1.8;
  return 2.3;
}

export function itemSizeBadge(item: WatchlistItem): string {
  if (isBookItem(item)) return `${Math.max(1, item.pages || 260)}p`;
  const h = itemDefaultHours(item);
  return `${Number.isInteger(h) ? h : h.toFixed(1)}h`;
}

export interface ShelfMetrics {
  spineW: number;
  spineH: number;
  covW: number;
  covH: number;
}

export function bookMetrics(pages?: number): ShelfMetrics {
  const p = Math.max(80, Math.min(1100, Number(pages) || 260));
  const t = (p - 80) / 1020;
  return {
    spineW: Math.round(24 + t * 30),
    spineH: Math.round(134 + t * 42),
    covW: Math.round(98 + t * 18),
    covH: Math.round(146 + t * 28),
  };
}

export function movieMetrics(hours?: number): ShelfMetrics {
  const f = Math.sqrt(Math.max(0.5, Math.min(50, Number(hours) || 2.3))) / Math.sqrt(50);
  return {
    spineW: Math.round(26 + f * 28),
    spineH: Math.round(146 + f * 26),
    covW: Math.round(102 + f * 18),
    covH: Math.round(148 + f * 26),
  };
}

export function getItemMetrics(item: WatchlistItem): ShelfMetrics {
  return isBookItem(item) ? bookMetrics(item.pages) : movieMetrics(itemDefaultHours(item));
}

export function itemSpineCap(item: WatchlistItem): { label: string; cls: string } {
  if (item.format === '4K UHD') return { label: '4K', cls: 'bg-zinc-950 text-amber-200 border-b border-amber-500' };
  if (item.kind === 'series') return { label: 'SER', cls: 'bg-teal-700 text-teal-100' };
  if (item.kind === 'anime') return { label: 'ANM', cls: 'bg-lime-700 text-lime-100' };
  if (item.kind === 'documentary') return { label: 'DOC', cls: 'bg-purple-700 text-purple-100' };
  return { label: 'FILM', cls: 'bg-blue-700 text-blue-50' };
}

export function itemCaseClass(item: WatchlistItem): string {
  if (isBookItem(item)) return 'media-case-book';
  if (item.format === '4K UHD') return 'media-case-uhd';
  if (item.kind === 'series') return 'media-case-series';
  if (item.kind === 'anime') return 'media-case-anime';
  return 'media-case-dvd';
}

export function formatHalfStarsText(rating: number): string {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5 ? 1 : 0;
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(Math.max(0, 5 - full - half));
}

export function effectiveItemDate(item: WatchlistItem): string {
  return item.completedDate || item.watchedDate || item.startDate || (item.updatedAt || '').slice(0, 10);
}

export function dateSpanDays(start?: string, end?: string, todayIso = todayIsoLocal()): string {
  if (!start) return '';
  const d1 = new Date(`${start}T00:00:00`).getTime();
  const d2 = new Date(`${end || todayIso}T00:00:00`).getTime();
  if (Number.isNaN(d1) || Number.isNaN(d2)) return '';
  const diff = Math.max(0, Math.round((d2 - d1) / 86400000));
  if (end) return diff === 0 ? 'Same day' : `${diff + 1}d`;
  return `Day ${diff + 1}`;
}

export function isSingleDateMedia(item: Pick<WatchlistItem, 'kind'>): boolean {
  return item.kind === 'movie' || item.kind === 'documentary';
}

export function dateRangeLabel(item: WatchlistItem): string {
  const s = item.startDate || '';
  const e = item.completedDate || item.watchedDate || '';
  if (isSingleDateMedia(item)) {
    const d = e || s;
    return d ? `Watched ${d}` : (item.updatedAt || '').slice(0, 10) ? `Added ${(item.updatedAt || '').slice(0, 10)}` : 'No date';
  }
  if (s && e) return s === e ? e : `${s} → ${e}`;
  if (e) return `Done ${e}`;
  if (s) return `Started ${s}`;
  const fallback = (item.updatedAt || '').slice(0, 10);
  return fallback ? `Added ${fallback}` : 'No date';
}

export function buildTimelineOptions(items: WatchlistItem[]): Array<{ value: string; label: string }> {
  const today = todayIsoLocal();
  const curMonth = today.slice(0, 7);
  const curYear = today.slice(0, 4);
  const monthName = new Date(`${curMonth}-01T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
  const years = new Set<string>([curYear]);
  for (const it of items) {
    const d = effectiveItemDate(it);
    if (d && d.length >= 4) years.add(d.slice(0, 4));
  }
  const sortedYears = Array.from(years).sort((a, b) => b.localeCompare(a)).slice(0, 4);
  const oldestCutoff = sortedYears[sortedYears.length - 1] || curYear;
  return [
    { value: 'all', label: 'Timeline: All' },
    { value: `m:${curMonth}`, label: monthName },
    ...sortedYears.map((y) => ({ value: `y:${y}`, label: y })),
    { value: `older:${oldestCutoff}`, label: `Before ${oldestCutoff}` },
  ];
}

export function matchesTimeline(item: WatchlistItem, timelineKey: string): boolean {
  if (!timelineKey || timelineKey === 'all') return true;
  const d = effectiveItemDate(item);
  if (!d) return false;
  if (timelineKey.startsWith('m:')) return d.startsWith(timelineKey.slice(2));
  if (timelineKey.startsWith('y:')) return d.startsWith(`${timelineKey.slice(2)}-`);
  if (timelineKey.startsWith('older:')) return d < `${timelineKey.slice(6)}-01-01`;
  return true;
}

export function sortMediaItems(items: WatchlistItem[], sortBy: MediaSortKey): WatchlistItem[] {
  const list = [...items];
  if (sortBy === 'custom') {
    return list.sort((a, b) => {
      const ao = typeof a.shelfOrder === 'number' ? a.shelfOrder : Number.MAX_SAFE_INTEGER;
      const bo = typeof b.shelfOrder === 'number' ? b.shelfOrder : Number.MAX_SAFE_INTEGER;
      if (ao !== bo) return ao - bo;
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
  }
  if (sortBy === 'recent') {
    return list.sort((a, b) => effectiveItemDate(b).localeCompare(effectiveItemDate(a)));
  }
  if (sortBy === 'size') {
    return list.sort((a, b) => {
      const sa = isBookItem(a) ? a.pages || 260 : itemDefaultHours(a) * 20;
      const sb = isBookItem(b) ? b.pages || 260 : itemDefaultHours(b) * 20;
      return sb - sa;
    });
  }
  if (sortBy === 'rating') {
    return list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  }
  return list.sort((a, b) => a.title.localeCompare(b.title));
}

export interface PackedSlot {
  item: WatchlistItem;
  metrics: ShelfMetrics;
  isFace: boolean;
  width: number;
}

export function packCupboardTiers(
  items: WatchlistItem[],
  maxRowPx: number,
  displayMode: MediaDisplayMode,
  selectedId: string | null
): PackedSlot[][] {
  const tiers: PackedSlot[][] = [];
  let row: PackedSlot[] = [];
  let used = 0;
  for (const item of items) {
    const metrics = getItemMetrics(item);
    const isFace = displayMode === 'covers' || Boolean(item.faceOut) || selectedId === item.id;
    const width = isFace ? metrics.covW : metrics.spineW;
    const gap = isFace ? 13 : 6;
    if (row.length > 0 && used + width + gap > maxRowPx) {
      tiers.push(row);
      row = [];
      used = 0;
    }
    row.push({ item, metrics, isFace, width });
    used += width + gap;
  }
  if (row.length > 0) tiers.push(row);
  return tiers;
}

export function makeMediaRecord(type: MediaRecordType, note: string, date = todayIsoLocal()): MediaRecordEntry {
  return {
    id: `rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    date,
    type,
    note: note.trim() || `${type} logged.`,
  };
}
