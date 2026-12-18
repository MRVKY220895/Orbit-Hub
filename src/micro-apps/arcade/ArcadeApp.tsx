import React, { useCallback, useEffect, useState } from 'react';
import { Gamepad2, Trophy, Sparkles } from 'lucide-react';
import { loadMicroAppData, saveMicroAppData } from '../../core/db';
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
  tagline: string;
  accent: string;
}> = [
  { id: 'snake', name: 'Snake Xenzia', tagline: 'Classic Nokia LCD & Neon mode', accent: '#10B981' },
  { id: 'tetris', name: 'Tetris', tagline: 'Tetrominoes, ghost preview & levels', accent: '#06B6D4' },
  { id: '2048', name: '2048', tagline: 'Fast tile-merging brain break', accent: '#F59E0B' },
  { id: 'memory', name: 'Memory Match', tagline: 'Quick focus card-flip challenge', accent: '#A855F7' },
];

export const ArcadeApp: React.FC<MicroAppProps> = ({ profile, onDataMutated, syncVersion }) => {
  const [activeGame, setActiveGame] = useState<GameId>('snake');
  const [scores, setScores] = useState<Partial<Record<GameId, number>>>({});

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
    },
    [profile.id, onDataMutated]
  );

  return (
    <div className="flex flex-col h-full">
      {/* Top Game Switcher Bar */}
      <div className="sticky top-0 z-20 bg-orbit-bg/90 backdrop-blur-md border-b border-white/6 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5">
          <Gamepad2 className="w-4 h-4 text-purple-400 shrink-0 mr-1" />
          {ARCADE_GAMES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setActiveGame(g.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
                activeGame === g.id
                  ? 'bg-purple-500/20 border-purple-500/40 text-purple-200'
                  : 'bg-orbit-card border-white/8 text-slate-400 hover:text-white'
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>
        <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-slate-400 shrink-0">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Modular Arcade · High Scores Synced
        </span>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 pb-24 sm:pb-8 max-w-5xl w-full mx-auto space-y-6">
        {/* Active Game Stage */}
        <div className="rounded-3xl bg-orbit-card border border-white/8 p-5 sm:p-7 flex flex-col items-center">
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
