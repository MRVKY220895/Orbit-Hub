import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crown,
  Eye,
  Flame,
  Gem,
  Leaf,
  Moon,
  Music,
  Rocket,
  RotateCcw,
  Star,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { playArcadeSfx } from '../arcadeAudio';
import { computeMemoryScore, computeMemoryStars } from '../arcadeEngine';

interface MemoryMatchGameProps {
  bestScore: number;
  onNewHighScore: (score: number) => void;
  onGameEnd?: (score: number) => void;
}

type DiffId = 'easy' | 'classic' | 'pro';
const DIFFS: Record<DiffId, { label: string; cols: number; pairs: number }> = {
  easy: { label: '3×4', cols: 4, pairs: 6 },
  classic: { label: '4×4', cols: 4, pairs: 8 },
  pro: { label: '4×5', cols: 5, pairs: 10 },
};

const ICON_POOL: Array<{
  id: string;
  Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  color: string;
}> = [
  { id: 'zap', Icon: Zap, color: '#FBBF24' },
  { id: 'flame', Icon: Flame, color: '#FB7185' },
  { id: 'rocket', Icon: Rocket, color: '#38BDF8' },
  { id: 'target', Icon: Target, color: '#F97316' },
  { id: 'gem', Icon: Gem, color: '#A78BFA' },
  { id: 'moon', Icon: Moon, color: '#94A3B8' },
  { id: 'leaf', Icon: Leaf, color: '#34D399' },
  { id: 'music', Icon: Music, color: '#EC4899' },
  { id: 'compass', Icon: Compass, color: '#2DD4BF' },
  { id: 'crown', Icon: Crown, color: '#FCD34D' },
];

type CardState = { id: number; key: string; matched: boolean };

function buildDeck(pairs: number): CardState[] {
  const chosen = ICON_POOL.slice(0, pairs);
  const arr = [...chosen, ...chosen].map((item, idx) => ({
    id: idx,
    key: item.id,
    matched: false,
  }));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const MemoryMatchGame: React.FC<MemoryMatchGameProps> = ({
  bestScore,
  onNewHighScore,
  onGameEnd,
}) => {
  const [diff, setDiff] = useState<DiffId>('classic');
  const spec = DIFFS[diff];
  const [deck, setDeck] = useState<CardState[]>(() => buildDeck(spec.pairs));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [missPair, setMissPair] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [started, setStarted] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [peekUsed, setPeekUsed] = useState(false);
  const [locked, setLocked] = useState(false);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const mismatchTimerRef = useRef<number | null>(null);

  const allMatched = useMemo(() => deck.every((c) => c.matched), [deck]);

  useEffect(() => {
    if (!started || allMatched) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [started, allMatched]);

  useEffect(() => () => {
    if (mismatchTimerRef.current) window.clearTimeout(mismatchTimerRef.current);
  }, []);

  const reset = (nextDiff: DiffId = diff) => {
    if (mismatchTimerRef.current) window.clearTimeout(mismatchTimerRef.current);
    setDiff(nextDiff);
    setDeck(buildDeck(DIFFS[nextDiff].pairs));
    setFlipped([]);
    setMissPair([]);
    setMoves(0);
    setCombo(0);
    setMaxCombo(0);
    setElapsedSec(0);
    setStarted(false);
    setPeeking(false);
    setPeekUsed(false);
    setLocked(false);
    setFinalScore(null);
  };

  const triggerPeek = () => {
    if (peekUsed || allMatched || locked) return;
    setPeekUsed(true);
    setPeeking(true);
    setLocked(true);
    playArcadeSfx('flip', 10);
    mismatchTimerRef.current = window.setTimeout(() => {
      setPeeking(false);
      setLocked(false);
    }, 1100);
  };

  const handleFlip = (index: number) => {
    if (locked || peeking || flipped.includes(index) || deck[index].matched) return;
    if (!started) setStarted(true);
    playArcadeSfx('flip', 8);

    const nextFlipped = [...flipped, index];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [a, b] = nextFlipped;
      if (deck[a].key === deck[b].key) {
        const nextCombo = combo + 1;
        const nextMax = Math.max(maxCombo, nextCombo);
        setCombo(nextCombo);
        setMaxCombo(nextMax);
        const updated = deck.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
        setDeck(updated);
        setFlipped([]);
        playArcadeSfx('match', 16);

        if (updated.every((c) => c.matched)) {
          const score = computeMemoryScore(spec.pairs, nextMoves, elapsedSec, nextMax);
          setFinalScore(score);
          playArcadeSfx('win', 36);
          if (score > bestScore) onNewHighScore(score);
          onGameEnd?.(score);
        }
      } else {
        setCombo(0);
        setLocked(true);
        setMissPair([a, b]);
        playArcadeSfx('miss', 12);
        mismatchTimerRef.current = window.setTimeout(() => {
          setFlipped([]);
          setMissPair([]);
          setLocked(false);
        }, 620);
      }
    }
  };

  const iconByKey = useMemo(() => new Map(ICON_POOL.map((x) => [x.id, x])), []);
  const stars = computeMemoryStars(spec.pairs, moves || spec.pairs);

  return (
    <div className="flex flex-col items-center gap-3.5 w-full">
      {/* Header Stats & Mode Picker */}
      <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
        <div className="flex items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-lg bg-orbit-bg border border-white/10 text-white font-semibold">
            {moves} moves
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-orbit-bg border border-white/10 text-slate-300">
            {fmtTime(elapsedSec)}
          </span>
          {combo > 1 && (
            <span className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold">
              {combo}×
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex p-0.5 rounded-lg bg-orbit-bg border border-white/10">
            {(['easy', 'classic', 'pro'] as DiffId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => reset(id)}
                className={`px-2 py-1 rounded-md text-[10.5px] font-semibold cursor-pointer ${
                  diff === id ? 'bg-purple-500/25 text-purple-200' : 'text-slate-400 hover:text-white'
                }`}
              >
                {DIFFS[id].label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={peekUsed || allMatched}
            onClick={triggerPeek}
            aria-label="Peek cards once"
            title="Peek all cards once (1s)"
            className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 disabled:opacity-35 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => reset()}
            aria-label="Restart Memory Match"
            className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="w-full max-w-[440px] flex items-center justify-between text-[11px] text-slate-400 px-0.5">
        <span className="inline-flex items-center gap-1 font-mono-num text-amber-300">
          <Trophy className="w-3 h-3" /> Best: {bestScore}
        </span>
        <span>{deck.filter((c) => c.matched).length / 2}/{spec.pairs} pairs</span>
      </div>

      {/* 3D Flip Card Grid */}
      <div
        className={`relative grid gap-2 sm:gap-2.5 w-full max-w-[350px] sm:max-w-[430px] ${
          spec.cols === 5 ? 'grid-cols-5' : 'grid-cols-4'
        }`}
      >
        {deck.map((card, idx) => {
          const revealed = peeking || card.matched || flipped.includes(idx);
          const isMiss = missPair.includes(idx);
          const meta = iconByKey.get(card.key);
          const CardIcon = meta?.Icon || Zap;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => handleFlip(idx)}
              aria-label={revealed ? `Card ${card.key}` : 'Hidden card'}
              className="arcade-card aspect-square bg-transparent border-0 p-0 cursor-pointer touch-manipulation"
            >
              <div
                className={`arcade-card-inner ${revealed ? 'is-flipped' : ''} ${
                  isMiss ? 'arcade-miss-shake' : ''
                }`}
              >
                {/* Front (Hidden) */}
                <div className="arcade-card-face rounded-xl bg-orbit-bg border border-white/12 hover:border-purple-400/45 flex items-center justify-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-white/12" />
                </div>
                {/* Back (Revealed Lucide Icon) */}
                <div
                  className={`arcade-card-face arcade-card-back rounded-xl border flex items-center justify-center ${
                    card.matched
                      ? 'bg-emerald-500/15 border-emerald-500/45'
                      : isMiss
                      ? 'bg-rose-500/15 border-rose-500/45'
                      : 'bg-white/[0.06] border-purple-400/45'
                  }`}
                >
                  <CardIcon
                    className={spec.cols === 5 ? 'w-6 h-6 sm:w-7 sm:h-7' : 'w-7 h-7 sm:w-9 sm:h-9'}
                    style={{ color: meta?.color || '#E2E8F0' }}
                  />
                </div>
              </div>
            </button>
          );
        })}

        {allMatched && (
          <div className="game-overlay absolute inset-0 rounded-2xl bg-black/78 backdrop-blur-xs flex flex-col items-center justify-center gap-2.5 p-4 text-center">
            <div className="flex items-center gap-1">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`w-5 h-5 ${n <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}`}
                />
              ))}
            </div>
            <div className="text-lg font-semibold text-white">Cleared!</div>
            <div className="text-xs font-mono-num text-emerald-400 font-semibold">
              Score {finalScore ?? computeMemoryScore(spec.pairs, moves, elapsedSec, maxCombo)}
            </div>
            <p className="text-[11px] text-slate-300 font-mono-num">
              {moves} moves · {fmtTime(elapsedSec)} · Best Combo {maxCombo}×
            </p>
            <button
              type="button"
              onClick={() => reset()}
              className="mt-1 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 cursor-pointer"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
