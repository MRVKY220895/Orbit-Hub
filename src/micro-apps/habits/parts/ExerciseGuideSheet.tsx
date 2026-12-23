import React, { useEffect, useState } from 'react';
import { ExternalLink, Pause, Play, Trash2, Link2, Check } from 'lucide-react';
import type { CatalogExercise } from '../types';
import { ExerciseVisual } from './ExerciseVisual';

interface ExerciseGuideSheetProps {
  exerciseName: string;
  catalogItem?: CatalogExercise;
  refUrl: string;
  onSaveUrl: (url: string) => void;
}

export const ExerciseGuideSheet: React.FC<ExerciseGuideSheetProps> = ({
  exerciseName,
  catalogItem,
  refUrl,
  onSaveUrl,
}) => {
  const [frame, setFrame] = useState<0 | 1>(0);
  const [playing, setPlaying] = useState(true);
  const [urlDraft, setUrlDraft] = useState(refUrl);

  useEffect(() => {
    setUrlDraft(refUrl);
  }, [refUrl]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setFrame((f) => (f === 0 ? 1 : 0)), 1150);
    return () => window.clearInterval(id);
  }, [playing]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start">
        <div className="relative">
          <ExerciseVisual
            catalogId={catalogItem?.id}
            name={exerciseName}
            size={128}
            showPhoto={Boolean(catalogItem?.id)}
            frame={frame}
          />
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause animation' : 'Play animation'}
            className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/75 text-white text-[10px] font-semibold cursor-pointer"
          >
            {playing ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
            {frame === 0 ? 'Start' : 'Peak'}
          </button>
        </div>

        <div className="space-y-2 min-w-0 flex-1">
          <div>
            <h4 className="text-sm font-bold text-white">{catalogItem?.name || exerciseName}</h4>
            {catalogItem ? (
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {catalogItem.primaryMuscles.map((m) => (
                  <span
                    key={m}
                    className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-semibold capitalize"
                  >
                    {m}
                  </span>
                ))}
                <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300 text-[10px] capitalize">
                  {catalogItem.equipment}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[10px] capitalize">
                  {catalogItem.level}
                </span>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 mt-1">
                Custom exercise — attach your preferred form video link below.
              </p>
            )}
          </div>

          {catalogItem && catalogItem.secondaryMuscles.length > 0 && (
            <div className="text-[11px] text-slate-400">
              Secondary:{' '}
              <span className="text-slate-300 capitalize">
                {catalogItem.secondaryMuscles.join(', ')}
              </span>
            </div>
          )}
        </div>
      </div>

      {catalogItem && catalogItem.instructions.length > 0 && (
        <div className="rounded-xl bg-orbit-bg border border-white/8 p-3 space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Form Instructions
          </div>
          <ol className="space-y-1.5 list-decimal list-inside text-xs text-slate-200 leading-relaxed">
            {catalogItem.instructions.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      <div className="rounded-xl bg-orbit-bg border border-white/8 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Link2 className="w-3 h-3" /> Reference Video URL
          </span>
          {refUrl && (
            <a
              href={refUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-400 hover:underline"
            >
              Watch <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://youtube.com/watch?v=..."
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={() => onSaveUrl(urlDraft)}
            aria-label="Save reference URL"
            className="p-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer shrink-0"
          >
            <Check className="w-3.5 h-3.5" />
          </button>
          {refUrl && (
            <button
              type="button"
              onClick={() => {
                setUrlDraft('');
                onSaveUrl('');
              }}
              aria-label="Delete reference URL"
              className="p-2 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
