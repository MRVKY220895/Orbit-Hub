import React, { useState } from 'react';
import { BarChart3, BookHeart, GraduationCap, Library, Plus, Search, Sparkles } from 'lucide-react';
import type { CourseItem, JournalEntry, WatchlistItem } from '../types';
import { CoursesTrackerPanel } from './media/CoursesTrackerPanel';
import { MediaCollectionList } from './media/MediaCollectionList';
import { MediaCupboardView } from './media/MediaCupboardView';
import { MediaDashboard } from './media/MediaDashboard';
import { MediaJournalTab } from './media/MediaJournalTab';
import { isBookItem, sortMediaItems, type MediaTabId, type ShareFormat } from './media/mediaMeta';
import { MediaSearchTab } from './media/MediaSearchTab';
import { MediaShareStudio } from './media/MediaShareStudio';

interface LifestylePanelProps {
  journalEntries: JournalEntry[];
  watchlist: WatchlistItem[];
  courses?: CourseItem[];
  onSaveCourses?: (courses: CourseItem[]) => void;
  creatorProfileHandle?: string;
  onSaveCreatorHandle?: (handle: string) => void;
  onSaveJournal: (entries: JournalEntry[]) => void;
  onSaveWatchlist: (items: WatchlistItem[]) => void;
  onCreateTaskFromJournal: (title: string, dueDate: string) => void;
  onNotify: (msg: string) => void;
}

export const LifestylePanel: React.FC<LifestylePanelProps> = ({
  journalEntries,
  watchlist,
  courses = [],
  onSaveCourses,
  creatorProfileHandle = '',
  onSaveCreatorHandle,
  onSaveJournal,
  onSaveWatchlist,
  onCreateTaskFromJournal,
  onNotify,
}) => {
  const [tab, setTab] = useState<MediaTabId>('dashboard');
  const [timeline, setTimeline] = useState<string>('all');
  const [starBucket, setStarBucket] = useState<number>(0);
  const [shareItemId, setShareItemId] = useState<string | null>(null);
  const [shareFormat, setShareFormat] = useState<ShareFormat>('single');
  const [localHandle, setLocalHandle] = useState<string>(creatorProfileHandle);

  const activeHandle = onSaveCreatorHandle ? creatorProfileHandle : localHandle;
  const saveHandle = (val: string) => {
    setLocalHandle(val);
    onSaveCreatorHandle?.(val);
  };

  const handleUpdateItem = (id: string, patch: (curr: WatchlistItem) => WatchlistItem) => {
    onSaveWatchlist(watchlist.map((w) => (w.id === id ? patch(w) : w)));
  };

  const handleDeleteItem = (id: string) => {
    onSaveWatchlist(watchlist.filter((w) => w.id !== id));
    onNotify('Removed from cupboard.');
  };

  const handleAddItem = (item: WatchlistItem, goTo: 'books' | 'movies') => {
    const bumped = watchlist.map((w) => ({
      ...w,
      shelfOrder: (typeof w.shelfOrder === 'number' ? w.shelfOrder : 0) + 1,
    }));
    onSaveWatchlist([{ ...item, shelfOrder: 0 }, ...bumped]);
    setTab(goTo);
  };

  const handleReorderKind = (kind: 'book' | 'movie', orderedIds: string[]) => {
    const orderMap = new Map<string, number>();
    orderedIds.forEach((id, idx) => orderMap.set(id, idx));
    const now = new Date().toISOString();
    // Preserve items of this kind that might be filtered out right now at the end
    const sameKindRest = sortMediaItems(
      watchlist.filter((w) => (kind === 'book' ? isBookItem(w) : !isBookItem(w)) && !orderMap.has(w.id)),
      'custom'
    );
    sameKindRest.forEach((w, idx) => orderMap.set(w.id, orderedIds.length + idx));
    onSaveWatchlist(
      watchlist.map((w) =>
        orderMap.has(w.id) ? { ...w, shelfOrder: orderMap.get(w.id), updatedAt: now } : w
      )
    );
  };

  const handleToggleAllFace = (kind: 'book' | 'movie', faceOut: boolean) => {
    const now = new Date().toISOString();
    onSaveWatchlist(
      watchlist.map((w) => {
        const match = kind === 'book' ? isBookItem(w) : !isBookItem(w);
        return match ? { ...w, faceOut, updatedAt: now } : w;
      })
    );
  };

  const openShareForItem = (id: string) => {
    setShareItemId(id);
    setShareFormat('single');
    setTab('share');
  };

  const openShelfie = () => {
    setShareFormat('shelfie');
    setTab('share');
  };

  const navMatch: MediaTabId = tab === 'books' || tab === 'movies' ? 'shelf' : tab;
  const mobileTitle =
    tab === 'dashboard'
      ? 'Media'
      : tab === 'shelf'
      ? 'Cupboard'
      : tab === 'books'
      ? 'Books'
      : tab === 'movies'
      ? 'Movies & Series'
      : tab === 'search'
      ? 'Add Title'
      : tab === 'journal'
      ? 'Journal'
      : 'Share';

  return (
    <div className="space-y-4">
      {/* Clean Mobile Header */}
      <div className="sm:hidden flex items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold text-white tracking-tight">{mobileTitle}</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Search titles"
            onClick={() => setTab('search')}
            className="w-9 h-9 rounded-xl bg-orbit-card border border-white/10 text-white flex items-center justify-center cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Add title"
            onClick={() => setTab('search')}
            className="w-9 h-9 rounded-xl bg-emerald-500 text-slate-950 font-extrabold flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Primary Module Tabs — Dashboard FIRST */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="hidden sm:inline-flex items-center gap-1 p-1 rounded-2xl bg-orbit-card border border-white/10">
          {(
            [
              ['dashboard', 'Dashboard', BarChart3],
              ['shelf', 'Cupboard', Library],
              ['courses', 'Courses', GraduationCap],
              ['search', 'Search & Add', Search],
              ['journal', 'Journal', BookHeart],
              ['share', 'Share', Sparkles],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                navMatch === id
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Mobile 5-Tab Bar */}
        <div className="sm:hidden grid grid-cols-5 gap-1 p-1 rounded-2xl bg-orbit-card border border-white/10 w-full">
          {(
            [
              ['dashboard', 'Home'],
              ['shelf', 'Shelf'],
              ['courses', 'Learn'],
              ['journal', 'Journal'],
              ['share', 'Share'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`py-2 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                navMatch === id ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="hidden sm:flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('search')}
            className="px-3 py-1.5 rounded-xl bg-indigo-500/15 border border-indigo-500/35 text-indigo-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Title
          </button>
          <button
            type="button"
            onClick={openShelfie}
            className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
          >
            Post Shelf ↗
          </button>
        </div>
      </div>

      {tab === 'dashboard' && (
        <MediaDashboard
          items={watchlist}
          journalEntries={journalEntries}
          timeline={timeline}
          onTimelineChange={setTimeline}
          onOpenCollection={(k) => setTab(k)}
          onFilterByStar={(star) => {
            setStarBucket(star);
            setTab('shelf');
          }}
          onShareItem={openShareForItem}
        />
      )}

      {tab === 'shelf' && (
        <MediaCupboardView
          items={watchlist}
          timeline={timeline}
          onTimelineChange={setTimeline}
          starBucket={starBucket}
          onClearStarBucket={() => setStarBucket(0)}
          onUpdateItem={handleUpdateItem}
          onDeleteItem={handleDeleteItem}
          onReorderKind={handleReorderKind}
          onToggleAllFace={handleToggleAllFace}
          onOpenCollection={(k) => setTab(k)}
          onShareItem={openShareForItem}
          onNotify={onNotify}
        />
      )}

      {(tab === 'books' || tab === 'movies') && (
        <MediaCollectionList
          collectionKind={tab}
          items={watchlist}
          timeline={timeline}
          onTimelineChange={setTimeline}
          onBackToCupboard={() => setTab('shelf')}
          onOpenSearch={() => setTab('search')}
          onUpdateItem={handleUpdateItem}
          onDeleteItem={handleDeleteItem}
          onShareItem={openShareForItem}
          onNotify={onNotify}
        />
      )}

      {tab === 'search' && (
        <MediaSearchTab
          existingCount={watchlist.length}
          onAddItem={handleAddItem}
          onNotify={onNotify}
        />
      )}

      {tab === 'journal' && (
        <MediaJournalTab
          journalEntries={journalEntries}
          onSaveJournal={onSaveJournal}
          onCreateTaskFromJournal={onCreateTaskFromJournal}
          onShareMoodRecap={() => {
            setShareFormat('journal');
            setTab('share');
          }}
          onNotify={onNotify}
        />
      )}

      {tab === 'courses' && (
        <CoursesTrackerPanel
          courses={courses}
          onSaveCourses={(next) => onSaveCourses?.(next)}
        />
      )}

      {tab === 'share' && (
        <MediaShareStudio
          items={watchlist}
          journalEntries={journalEntries}
          creatorHandle={activeHandle}
          initialItemId={shareItemId}
          initialFormat={shareFormat}
          onSaveHandle={saveHandle}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
