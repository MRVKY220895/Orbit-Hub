import React, { useCallback, useEffect, useState } from 'react';
import { Gamepad2, Trophy, Sparkles, UploadCloud } from 'lucide-react';
import { loadMicroAppData, saveMicroAppData } from '../../core/db';
import { submitArcadeHighScore, type ArcadeGameId } from '../../core/arcadeLeaderboard';
import type { MicroAppProps } from '../../core/types';
import { SnakeXenziaGame } from './components/SnakeXenziaGame';
import { TetrisGame } from './components/TetrisGame';
import { Game2048 } from './components/Game2048';
import { MemoryMatchGame } from './components/MemoryMatchGame';

export const ARCADE_APP_ID = 'arcade';

type GameId = 'snake' | 'tetris' | '2048' | 'memory';

interface ArcadeDatabase {
  version: number;
  highScores: Partial<Record<GameId, number>>;
  updatedAt: string;
}

const ARCADE_GAMES: Array<{
  id: GameId;
  name: string;
  shortName: string;
  tagline: string;
  accent: string;
}> = [
  { id: 'snake', name: 'Snake Xenzia', shortName: 'Snake', tagline: 'Classic Nokia LCD & Neon mode', accent: '#10B981' },
  { id: 'tetris', name: 'Tetris', shortName: 'Tetris', tagline: 'Tetrominoes, ghost preview & levels', accent: '#06B6D4' },
  { id: '2048', name: '2048', shortName: '2048', tagline: 'Fast tile-merging brain break', accent: '#F59E0B' },
  { id: 'memory', name: 'Memory Match', shortName: 'Memory', tagline: 'Quick focus card-flip challenge', accent: '#A855F7' },
];

export const ArcadeApp: React.FC<MicroAppProps> = ({ profile, onDataMutated, syncVersion }) => {
  const [activeGame, setActiveGame] = useState<GameId>('snake');
  const [scores, setScores] = useState<Partial<Record<GameId, number>>>({});
  const [boardNote, setBoardNote] = useState<string>('');

  useEffect(() => {
    let active = true;
    loadMicroAppData<ArcadeDatabase>(profile.id, ARCADE_APP_ID).then((data) => {
      if (!active) return;
      if (data?.highScores) setScores(data.highScores);
    });
    return () => {
      active = false;
    };
  }, [profile.id, syncVersion]);

  const handleHighScore = useCallback(
    async (gameId: GameId, score: number) => {
      setScores((prev) => {
        if ((prev[gameId] || 0) >= score) return prev;
        const next = { ...prev, [gameId]: score };
        saveMicroAppData<ArcadeDatabase>(profile.id, ARCADE_APP_ID, {
          version: 1,
          highScores: next,
          updatedAt: new Date().toISOString(),
        }).then(() => onDataMutated());
        return next;
      });
      // Silently publish personal best to Community Global Leaderboard when signed in
      submitArcadeHighScore(gameId as ArcadeGameId, score, profile.name)
        .then((res) => {
          if (res.ok) setBoardNote(`Synced ${gameId} best (${score}) to Community Leaderboard!`);
        })
        .catch(() => {});
    },
    [profile.id, profile.name, onDataMutated]
  );

  const handleManualPublish = async () => {
    const sc = scores[activeGame] || 0;
    if (sc < 10) {
      setBoardNote('Play once to score 10+ before publishing.');
      return;
    }
    const res = await submitArcadeHighScore(activeGame as ArcadeGameId, sc, profile.name);
    setBoardNote(res.ok ? `Published ${activeGame} score (${sc}) globally!` : res.reason || 'Sign in to publish.');
  };

  return (
    <div className="flex flex-col h-full">
      {/* Top Game Switcher Bar */}
      <div className="sticky top-0 z-20 bg-orbit-bg/90 backdrop-blur-md border-b border-white/6 px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
          <Gamepad2 className="w-4 h-4 text-purple-400 shrink-0 mr-0.5" />
          {ARCADE_GAMES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setActiveGame(g.id)}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition shrink-0 cursor-pointer ${
                activeGame === g.id
                  ? 'bg-purple-500/20 border-purple-500/40 text-purple-200'
                  : 'bg-orbit-card border-white/8 text-slate-400 hover:text-white'
              }`}
            >
              <span className="sm:hidden">{g.shortName}</span>
              <span className="hidden sm:inline">{g.name}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleManualPublish}
            className="orbit-tap px-2.5 py-1.5 rounded-xl border border-amber-400/35 bg-amber-500/12 text-amber-300 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <UploadCloud className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Publish Best</span>
            <span className="sm:hidden">Rank</span>
          </button>
          <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-slate-400">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Community Leaderboard
          </span>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6 pb-28 sm:pb-8 max-w-5xl w-full mx-auto space-y-5">
        {boardNote && (
          <div className="px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-400/30 text-[11px] text-amber-200 text-center">
            {boardNote}
          </div>
        )}
        {/* Active Game Stage */}
        <div className="rounded-3xl bg-orbit-card border border-white/8 p-3.5 sm:p-7 flex flex-col items-center">
          {activeGame === 'snake' && (
            <SnakeXenziaGame
              highScore={scores.snake || 0}
              onNewHighScore={(s) => handleHighScore('snake', s)}
            />
          )}
          {activeGame === 'tetris' && (
            <TetrisGame
              highScore={scores.tetris || 0}
              onNewHighScore={(s) => handleHighScore('tetris', s)}
            />
          )}
          {activeGame === '2048' && (
            <Game2048
              highScore={scores['2048'] || 0}
              onNewHighScore={(s) => handleHighScore('2048', s)}
            />
          )}
          {activeGame === 'memory' && (
            <MemoryMatchGame
              bestScore={scores.memory || 0}
              onNewHighScore={(s) => handleHighScore('memory', s)}
            />
          )}
        </div>

        {/* Game Shelf & High Scores */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {ARCADE_GAMES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setActiveGame(g.id)}
              className={`p-3.5 rounded-2xl text-left border transition ${
                activeGame === g.id
                  ? 'bg-purple-500/10 border-purple-500/40'
                  : 'bg-orbit-card border-white/8 hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-white">{g.name}</span>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-mono-num text-amber-300">
                  <Trophy className="w-3 h-3" /> {scores[g.id] || 0}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">{g.tagline}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
