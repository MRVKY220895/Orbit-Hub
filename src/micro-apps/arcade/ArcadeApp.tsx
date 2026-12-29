import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MobileTabDropdown } from '../../shell/MobileTabDropdown';
import {
  Gamepad2,
  Grid2x2,
  Layers,
  Maximize2,
  Minimize2,
  Trophy,
  UploadCloud,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { loadMicroAppData, saveMicroAppData } from '../../core/db';
import { submitArcadeHighScore, type ArcadeGameId } from '../../core/arcadeLeaderboard';
import type { MicroAppProps } from '../../core/types';
import { isArcadeMuted, setArcadeMuted } from './arcadeAudio';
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
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'snake', name: 'Snake Xenzia', shortName: 'Snake', tagline: 'Nokia LCD, bonus bugs & adaptive speed', Icon: Gamepad2 },
  { id: 'tetris', name: 'Tetris', shortName: 'Tetris', tagline: '7-bag, Hold, Lock delay & wall kicks', Icon: Layers },
  { id: '2048', name: '2048', shortName: '2048', tagline: 'Undo, auto-save & 4×4 / 5×5 modes', Icon: Grid2x2 },
  { id: 'memory', name: 'Memory Match', shortName: 'Memory', tagline: '3D flips, combos, peek & 3 grids', Icon: Trophy },
];

export const ArcadeApp: React.FC<MicroAppProps> = ({ profile, onDataMutated, syncVersion }) => {
  const [activeGame, setActiveGame] = useState<GameId>('snake');
  const [scores, setScores] = useState<Partial<Record<GameId, number>>>({});
  const [muted, setMuted] = useState<boolean>(() => isArcadeMuted());
  const [focusMode, setFocusMode] = useState(false);
  const [boardNote, setBoardNote] = useState<string>('');
  const bestScoresRef = useRef<Partial<Record<GameId, number>>>({});
  const noteTimerRef = useRef<number | null>(null);

  const showNote = useCallback((msg: string) => {
    setBoardNote(msg);
    if (noteTimerRef.current) window.clearTimeout(noteTimerRef.current);
    noteTimerRef.current = window.setTimeout(() => setBoardNote(''), 3200);
  }, []);

  useEffect(() => {
    let active = true;
    loadMicroAppData<ArcadeDatabase>(profile.id, ARCADE_APP_ID).then((data) => {
      if (!active) return;
      if (data?.highScores) {
        setScores(data.highScores);
        bestScoresRef.current = data.highScores;
      }
    });
    return () => {
      active = false;
      if (noteTimerRef.current) window.clearTimeout(noteTimerRef.current);
    };
  }, [profile.id, syncVersion]);

  // Save personal best locally immediately (zero Firestore write spam mid-game!)
  const handleHighScore = useCallback(
    (gameId: GameId, score: number) => {
      if ((bestScoresRef.current[gameId] || 0) >= score) return;
      const next = { ...bestScoresRef.current, [gameId]: score };
      bestScoresRef.current = next;
      setScores(next);
      saveMicroAppData<ArcadeDatabase>(profile.id, ARCADE_APP_ID, {
        version: 1,
        highScores: next,
        updatedAt: new Date().toISOString(),
      })
        .then(() => onDataMutated())
        .catch(() => {});
    },
    [profile.id, onDataMutated]
  );

  // Sync personal best to Global Community Leaderboard ONLY on Game Over / Clear / manual publish
  const handleGameEnd = useCallback(
    (gameId: GameId, finalScore: number) => {
      const best = Math.max(bestScoresRef.current[gameId] || 0, finalScore);
      if (best < 10) return;
      submitArcadeHighScore(gameId as ArcadeGameId, best, profile.name)
        .then((res) => {
          if (res.ok) showNote(`Synced ${gameId} best (${best.toLocaleString()}) to Leaderboard!`);
        })
        .catch(() => {});
    },
    [profile.name, showNote]
  );

  const handleManualPublish = async () => {
    const sc = bestScoresRef.current[activeGame] || scores[activeGame] || 0;
    if (sc < 10) {
      showNote('Score 10+ first to publish globally.');
      return;
    }
    const res = await submitArcadeHighScore(activeGame as ArcadeGameId, sc, profile.name);
    showNote(res.ok ? `Published ${activeGame} best (${sc.toLocaleString()})!` : res.reason || 'Sign in to publish.');
  };

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setArcadeMuted(next);
    showNote(next ? 'Arcade sound muted' : 'Arcade sound ON');
  };

  return (
    <div className={`flex flex-col h-full ${focusMode ? 'fixed inset-0 z-50 bg-orbit-bg' : ''}`}>
      {/* Game Switcher: compact dropdown inline on mobile, underline bar on desktop */}
      <div className="sticky top-0 z-20 bg-orbit-bg/95 backdrop-blur-md border-b border-white/8 px-3 sm:px-6 flex items-center justify-between gap-2 py-2 sm:py-0">
        <MobileTabDropdown
          ariaLabel="Arcade games"
          compact
          className="flex-1 min-w-0"
          activeId={activeGame}
          onSelect={(id) => setActiveGame(id as GameId)}
          options={ARCADE_GAMES.map((g) => ({
            id: g.id,
            label: g.name,
            shortLabel: g.shortName,
            icon: <g.Icon className="w-3.5 h-3.5" />,
          }))}
        />
        <div className="hidden sm:flex sm:items-center sm:gap-1">
          {ARCADE_GAMES.map((g) => {
            const active = activeGame === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGame(g.id)}
                className={`relative justify-center sm:justify-start px-1.5 sm:px-3.5 py-2.5 sm:py-3 text-xs sm:text-[13px] whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                  active ? 'text-white font-semibold' : 'text-slate-400 hover:text-slate-200 font-medium'
                }`}
              >
                <g.Icon className="w-3.5 h-3.5 hidden sm:block" />
                <span className="sm:hidden">{g.shortName}</span>
                <span className="hidden sm:inline">{g.name}</span>
                {active && (
                  <span className="absolute left-2 right-2 bottom-0 h-[2px] bg-emerald-400 rounded-t-full" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-1.5 shrink-0 sm:py-1.5">
          <button
            type="button"
            onClick={toggleSound}
            aria-label={muted ? 'Unmute Arcade sound' : 'Mute Arcade sound'}
            title={muted ? 'Unmute sound' : 'Mute sound'}
            className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-slate-500" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setFocusMode((v) => !v)}
            aria-label={focusMode ? 'Exit fullscreen' : 'Focus mode'}
            title={focusMode ? 'Exit focus mode' : 'Focus mode'}
            className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleManualPublish}
            className="h-8 px-2.5 rounded-lg border border-amber-400/35 bg-amber-500/12 hover:bg-amber-500/20 text-amber-300 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <UploadCloud className="w-3.5 h-3.5 shrink-0" />
            <span>Publish Best</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className={`flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6 ${focusMode ? 'pb-8' : 'pb-28 sm:pb-8'} max-w-5xl w-full mx-auto space-y-4`}>
        {boardNote && (
          <div className="px-3 py-2 rounded-lg bg-emerald-500/12 border border-emerald-500/30 text-[11.5px] text-emerald-300 text-center font-medium">
            {boardNote}
          </div>
        )}

        {/* Active Game Stage */}
        <div className="rounded-2xl bg-orbit-card border border-white/8 p-3 sm:p-6 flex flex-col items-center">
          {activeGame === 'snake' && (
            <SnakeXenziaGame
              highScore={scores.snake || 0}
              onNewHighScore={(s) => handleHighScore('snake', s)}
              onGameEnd={(s) => handleGameEnd('snake', s)}
            />
          )}
          {activeGame === 'tetris' && (
            <TetrisGame
              highScore={scores.tetris || 0}
              onNewHighScore={(s) => handleHighScore('tetris', s)}
              onGameEnd={(s) => handleGameEnd('tetris', s)}
            />
          )}
          {activeGame === '2048' && (
            <Game2048
              highScore={scores['2048'] || 0}
              onNewHighScore={(s) => handleHighScore('2048', s)}
              onGameEnd={(s) => handleGameEnd('2048', s)}
            />
          )}
          {activeGame === 'memory' && (
            <MemoryMatchGame
              bestScore={scores.memory || 0}
              onNewHighScore={(s) => handleHighScore('memory', s)}
              onGameEnd={(s) => handleGameEnd('memory', s)}
            />
          )}
        </div>

        {/* Game Shelf & Personal Bests */}
        {!focusMode && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {ARCADE_GAMES.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGame(g.id)}
                className={`p-3 rounded-xl text-left border transition cursor-pointer ${
                  activeGame === g.id
                    ? 'bg-emerald-500/10 border-emerald-500/35'
                    : 'bg-orbit-card border-white/8 hover:border-white/18'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-white truncate">{g.name}</span>
                  <span className="inline-flex items-center gap-0.5 text-[10.5px] font-mono-num text-amber-300 shrink-0">
                    <Trophy className="w-3 h-3" /> {scores[g.id] || 0}
                  </span>
                </div>
                <p className="text-[10.5px] text-slate-400 mt-1 leading-snug">{g.tagline}</p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
