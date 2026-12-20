import React, { useCallback, useEffect, useState } from 'react';
import { Trophy, RefreshCw, Trash2, Medal, Gamepad2 } from 'lucide-react';
import {
  ARCADE_GAME_LABELS,
  deleteLeaderboardEntry,
  fetchArcadeLeaderboard,
  type ArcadeGameId,
  type LeaderboardEntry,
} from '../../../core/arcadeLeaderboard';
import type { useCommunityApp } from './useCommunityApp';

interface Props {
  ctx: ReturnType<typeof useCommunityApp>;
}

const GAME_FILTERS: Array<{ id: 'all' | ArcadeGameId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'snake', label: 'Snake' },
  { id: 'tetris', label: 'Tetris' },
  { id: '2048', label: '2048' },
  { id: 'memory', label: 'Memory' },
];

export const CommunityLeaderboardTab: React.FC<Props> = ({ ctx }) => {
  const { section, cloud, isModerator, showToast } = ctx;
  const [gameFilter, setGameFilter] = useState<'all' | ArcadeGameId>('all');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchArcadeLeaderboard(gameFilter === 'all' ? undefined : gameFilter);
      setEntries(data);
    } finally {
      setLoading(false);
    }
  }, [gameFilter]);

  useEffect(() => {
    if (section === 'leaderboard') {
      load();
    }
  }, [section, load]);

  if (section !== 'leaderboard') return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
          {GAME_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setGameFilter(f.id)}
              className={`orbit-tap px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap cursor-pointer ${
                gameFilter === f.id
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : 'bg-orbit-card border-white/8 text-slate-400 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="orbit-tap px-3 py-1.5 rounded-xl border border-white/10 bg-orbit-card text-xs font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="rounded-2xl bg-orbit-card border border-white/8 overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-white">
            <Trophy className="w-4 h-4 text-amber-400" />
            Global Arcade Leaderboard
          </div>
          <span className="text-[10.5px] text-slate-400">
            Play in Arcade while signed in to sync your best
          </span>
        </div>

        {loading && entries.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading global scores...</div>
        ) : entries.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Gamepad2 className="w-8 h-8 mx-auto text-slate-600" />
            <p className="text-xs font-semibold text-slate-300">No global scores posted yet</p>
            <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
              Open Arcade, beat 10 points in Snake, Tetris, 2048, or Memory Match, and hit Publish Best to claim Rank #1!
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/6">
            {entries.map((entry, idx) => {
              const rank = idx + 1;
              const isMe = Boolean(cloud.user && entry.uid === cloud.user.uid);
              const medalColor =
                rank === 1
                  ? 'text-amber-300 bg-amber-500/15 border-amber-400/45'
                  : rank === 2
                  ? 'text-slate-200 bg-slate-400/15 border-slate-300/35'
                  : rank === 3
                  ? 'text-orange-300 bg-orange-500/15 border-orange-400/40'
                  : 'text-slate-400 bg-white/5 border-white/10';
              return (
                <div
                  key={entry.id}
                  className={`px-4 py-3 flex items-center justify-between gap-3 ${
                    isMe ? 'bg-emerald-500/8' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl border text-xs font-extrabold font-mono-num flex items-center justify-center shrink-0 ${medalColor}`}
                    >
                      {rank <= 3 ? <Medal className="w-4 h-4" /> : rank}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs sm:text-sm font-bold text-white truncate">
                          {entry.displayName}
                        </span>
                        {isMe && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        {ARCADE_GAME_LABELS[entry.gameId]}
                        {entry.updatedAt ? ` · ${entry.updatedAt.slice(0, 10)}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-sm sm:text-base font-extrabold font-mono-num text-amber-300">
                      {entry.score.toLocaleString()}
                    </span>
                    {(isModerator || isMe) && (
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteLeaderboardEntry(entry.id);
                          setEntries((prev) => prev.filter((e) => e.id !== entry.id));
                          showToast('Removed leaderboard entry.');
                        }}
                        title="Delete entry"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
