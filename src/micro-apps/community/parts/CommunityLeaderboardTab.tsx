import React, { useCallback, useEffect, useState } from 'react';
import { Gamepad2, Plus, RefreshCw, ThumbsDown, ThumbsUp, Trash2 } from 'lucide-react';
import {
  ARCADE_GAME_LABELS,
  deleteLeaderboardEntry,
  fetchArcadeLeaderboard,
  type ArcadeGameId,
  type LeaderboardEntry,
} from '../../../core/arcadeLeaderboard';
import type { CommunityAppController } from './useCommunityApp';

interface Props {
  ctx: CommunityAppController;
}

export const CommunityLeaderboardTab: React.FC<Props> = ({ ctx }) => {
  const {
    section,
    cloud,
    isModerator,
    showToast,
    gameSuggestions,
    handleToggleGameVote,
    handleDeleteGame,
    openShareModal,
  } = ctx;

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
      void load();
    }
  }, [section, load]);

  if (section !== 'leaderboard') return null;

  const uid = cloud.user?.uid || '';
  const podium = entries.length >= 3 ? [entries[1], entries[0], entries[2]] : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-6 items-start">
      {/* Global Leaderboard Panel */}
      <div className="rounded-2xl bg-orbit-card border border-white/8 overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Global leaderboard</h2>
          <div className="flex items-center gap-2">
            <select
              aria-label="Filter leaderboard game"
              value={gameFilter}
              onChange={(e) => setGameFilter(e.target.value as 'all' | ArcadeGameId)}
              className="media-select px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-slate-200"
            >
              <option value="all">All games</option>
              <option value="snake">Snake Xenzia</option>
              <option value="tetris">Tetris</option>
              <option value="2048">2048</option>
              <option value="memory">Memory Match</option>
            </select>
            <button
              type="button"
              onClick={load}
              disabled={loading}
              aria-label="Refresh leaderboard"
              className="w-8 h-8 rounded-lg border border-white/10 bg-orbit-bg text-slate-400 hover:text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {podium.length === 3 && (
          <div className="grid grid-cols-3 gap-2 p-4 border-b border-white/6 items-end">
            {podium.map((p, idx) => (
              <div
                key={p.id}
                className={`rounded-xl p-2.5 text-center border ${
                  idx === 1
                    ? 'bg-emerald-500/10 border-emerald-500/35 pt-3.5'
                    : 'bg-orbit-bg border-white/6'
                }`}
              >
                <div
                  className={`text-[10.5px] font-mono-num font-semibold mb-1 ${
                    idx === 1 ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {idx === 1 ? '#1' : idx === 0 ? '#2' : '#3'}
                </div>
                <div className="text-xs font-semibold text-white truncate">{p.displayName}</div>
                <div
                  className={`text-sm font-mono-num font-semibold mt-0.5 ${
                    idx === 1 ? 'text-emerald-400' : 'text-slate-200'
                  }`}
                >
                  {p.score.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {ARCADE_GAME_LABELS[p.gameId]}
                </div>
              </div>
            ))}
          </div>
        )}

        {loading && entries.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading global scores...</div>
        ) : entries.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Gamepad2 className="w-7 h-7 mx-auto text-slate-600" />
            <p className="text-xs font-semibold text-slate-200">No global scores posted yet</p>
            <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
              Open Arcade, beat 10 points, and hit Publish Best to claim Rank #1.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/6">
            {entries.map((entry, idx) => {
              const isMe = Boolean(uid && entry.uid === uid);
              return (
                <div
                  key={entry.id}
                  className={`px-4 py-2.5 flex items-center justify-between gap-3 ${
                    isMe ? 'bg-emerald-500/8' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-5 text-[11px] font-mono-num font-semibold text-slate-500 shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-[13px] font-semibold text-white truncate">
                        {entry.displayName}
                        {isMe && (
                          <span className="ml-1.5 text-[10.5px] font-medium text-emerald-400">
                            You
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {ARCADE_GAME_LABELS[entry.gameId]}
                        {entry.updatedAt ? ` · ${entry.updatedAt.slice(0, 10)}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs sm:text-sm font-mono-num font-semibold text-white">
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
                        aria-label="Delete entry"
                        className="p-1 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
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

      {/* Vote: Add Next Arcade Game */}
      <div className="rounded-2xl bg-orbit-card border border-white/8 overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Vote next game</h2>
          <button
            type="button"
            onClick={() => openShareModal('game')}
            className="h-7 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-[11.5px] font-medium text-slate-100 inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Suggest
          </button>
        </div>

        {gameSuggestions.length === 0 ? (
          <div className="p-6 text-center space-y-2 text-xs text-slate-500">
            <p>No game suggestions yet.</p>
            <p>Suggest Wordle, Sudoku, Minesweeper, or Chess puzzles for players to vote on.</p>
          </div>
        ) : (
          <div className="divide-y divide-white/6">
            {gameSuggestions.map((g) => {
              const liked = Boolean(uid && g.likerUids.includes(uid));
              const unliked = Boolean(uid && g.unlikerUids.includes(uid));
              const canDel = isModerator || (uid && g.authorUid === uid);
              return (
                <div key={g.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-white truncate">{g.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {g.category} · by {g.authorName}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="inline-flex items-center h-7 rounded-lg bg-orbit-bg border border-white/10 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => handleToggleGameVote(g, 'like')}
                        aria-label={`Like ${g.title}`}
                        className={`h-full px-2 inline-flex items-center gap-1 text-[11.5px] font-mono-num cursor-pointer ${
                          liked
                            ? 'bg-emerald-500/15 text-emerald-400 font-semibold'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <ThumbsUp className="w-3 h-3" />
                        <span>{g.likerUids.length}</span>
                      </button>
                      <span className="w-px h-3.5 bg-white/10" />
                      <button
                        type="button"
                        onClick={() => handleToggleGameVote(g, 'unlike')}
                        aria-label={`Unlike ${g.title}`}
                        className={`h-full px-2 inline-flex items-center gap-1 text-[11.5px] font-mono-num cursor-pointer ${
                          unliked
                            ? 'bg-rose-500/15 text-rose-400 font-semibold'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <ThumbsDown className="w-3 h-3" />
                        <span>{g.unlikerUids.length}</span>
                      </button>
                    </div>
                    {canDel && (
                      <button
                        type="button"
                        onClick={() => handleDeleteGame(g.id)}
                        aria-label={`Delete ${g.title}`}
                        className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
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
