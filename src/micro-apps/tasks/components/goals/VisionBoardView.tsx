import React, { useState } from 'react';
import { ImagePlus, Target, Trash2 } from 'lucide-react';
import { compressImageFileToDataUrl } from '../../../../core/imageCompress';
import type { LifeGoal, VisionBoardItem } from '../../types';

interface VisionBoardViewProps {
  items: VisionBoardItem[];
  goals: LifeGoal[];
  onSaveItems: (next: VisionBoardItem[]) => void;
}

export const VisionBoardView: React.FC<VisionBoardViewProps> = ({
  items,
  goals,
  onSaveItems,
}) => {
  const [caption, setCaption] = useState('');
  const [goalId, setGoalId] = useState('');
  const [busy, setBusy] = useState(false);

  const handleUpload = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxDim: 640,
        quality: 0.72,
      });
      const card: VisionBoardItem = {
        id: `vis_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        imageDataUrl: compressed.dataUrl,
        caption: caption.trim() || 'Focus on what matters',
        goalId: goalId || undefined,
        createdAt: new Date().toISOString(),
      };
      onSaveItems([card, ...items]);
      setCaption('');
      setGoalId('');
    } finally {
      setBusy(false);
    }
  };

  const goalMap = new Map(goals.map((g) => [g.id, g.title]));

  return (
    <div className="space-y-4 text-xs">
      <div className="p-3.5 rounded-2xl bg-orbit-card border border-white/8 flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Short affirmation or caption..."
          className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500"
        />
        <select
          aria-label="Link to goal"
          value={goalId}
          onChange={(e) => setGoalId(e.target.value)}
          className="px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200 cursor-pointer"
        >
          <option value="">No linked goal</option>
          {goals.map((g) => (
            <option key={g.id} value={g.id}>{g.title}</option>
          ))}
        </select>
        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer transition">
          <ImagePlus className="w-3.5 h-3.5" /> {busy ? 'Saving...' : 'Add Photo'}
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            className="hidden"
            onChange={(e) => {
              void handleUpload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {items.length === 0 ? (
        <div className="p-8 rounded-2xl bg-orbit-card border border-dashed border-white/10 text-center space-y-1 text-slate-400">
          <p className="font-semibold text-slate-200">Your Vision Board is empty</p>
          <p className="text-[11px]">Pin compressed inspirational photos and link them to your Life Goals.</p>
        </div>
      ) : (
        <div className="columns-1 sm:columns-2 lg:columns-3 gap-3 space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="break-inside-avoid rounded-2xl bg-orbit-card border border-white/8 overflow-hidden shadow-sm group"
            >
              <div className="relative">
                <img
                  loading="lazy"
                  decoding="async"
                  src={item.imageDataUrl}
                  alt={item.caption}
                  className="w-full object-cover max-h-72"
                />
                <button
                  type="button"
                  aria-label="Delete vision card"
                  onClick={() => onSaveItems(items.filter((x) => x.id !== item.id))}
                  className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 text-white hover:bg-rose-500 cursor-pointer transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="p-3 space-y-1">
                <p className="text-xs font-semibold text-white leading-snug">{item.caption}</p>
                {item.goalId && goalMap.get(item.goalId) && (
                  <div className="inline-flex items-center gap-1 text-[10.5px] text-emerald-400 font-semibold">
                    <Target className="w-3 h-3" /> {goalMap.get(item.goalId)}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
