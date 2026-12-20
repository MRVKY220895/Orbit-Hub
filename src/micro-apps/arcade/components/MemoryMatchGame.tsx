import React, { useMemo, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';

interface MemoryMatchGameProps {
  bestScore: number;
  onNewHighScore: (score: number) => void;
}

const SYMBOLS = ['⚡', '🔥', '🚀', '🎯', '💎', '🌙', '🍀', '🎵'];

function buildDeck() {
  const arr = [...SYMBOLS, ...SYMBOLS].map((sym, idx) => ({
    id: idx,
    sym,
    matched: false,
  }));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const MemoryMatchGame: React.FC<MemoryMatchGameProps> = ({ bestScore, onNewHighScore }) => {
  const [deck, setDeck] = useState(buildDeck);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const allMatched = useMemo(() => deck.every((c) => c.matched), [deck]);

  const reset = () => {
    setDeck(buildDeck());
    setFlipped([]);
    setMoves(0);
    setLocked(false);
  };

  const handleFlip = (index: number) => {
    if (locked || flipped.includes(index) || deck[index].matched) return;
    const nextFlipped = [...flipped, index];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [a, b] = nextFlipped;
      if (deck[a].sym === deck[b].sym) {
        const updated = deck.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
        setDeck(updated);
        setFlipped([]);
        if (updated.every((c) => c.matched)) {
          const score = Math.max(100, 1000 - nextMoves * 35);
          if (score > bestScore) onNewHighScore(score);
        }
      } else {
        setLocked(true);
        setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 650);
      }
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="w-full max-w-[440px] flex items-center justify-between text-xs font-mono-num">
        <span className="px-3 py-1 rounded-xl bg-orbit-bg border border-white/10 text-white font-bold">
          Moves: {moves}
        </span>
        <span className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold inline-flex items-center gap-1">
          <Trophy className="w-3.5 h-3.5" /> Best: {bestScore}
        </span>
        <button
          type="button"
          onClick={reset}
          className="p-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2 sm:gap-3 w-full max-w-[340px] sm:max-w-[420px]">
        {deck.map((card, idx) => {
          const revealed = card.matched || flipped.includes(idx);
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => handleFlip(idx)}
              className={`orbit-tap aspect-square rounded-2xl text-2xl sm:text-4xl font-bold border transition flex items-center justify-center touch-manipulation ${
                card.matched
                  ? 'bg-emerald-500/20 border-emerald-500/50'
                  : revealed
                  ? 'bg-indigo-500/20 border-indigo-400/50'
                  : 'bg-orbit-bg border-white/10 hover:border-white/30'
              }`}
            >
              {revealed ? card.sym : '?'}
            </button>
          );
        })}
      </div>

      {allMatched && (
        <div className="text-xs font-bold text-emerald-400">
          Cleared in {moves} moves! Score: {Math.max(100, 1000 - moves * 35)}
        </div>
      )}
    </div>
  );
};
