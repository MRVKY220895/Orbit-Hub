import React, { useState } from 'react';
import {
  Cake,
  Camera,
  Dumbbell,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import type { DayPhotoSlot, DayVisualQuadrant } from './dayPhotoAggregator';

interface DayQuadrantCardProps {
  quadrant: DayVisualQuadrant;
  dateLabel: string;
  onUploadSlotPhoto: (target: NonNullable<DayPhotoSlot['uploadTarget']>, file: File) => void;
  onRemoveOccasionPhoto?: () => void;
}

const ACCENT_CHIP: Record<DayPhotoSlot['accent'], string> = {
  sky: 'bg-sky-500/20 text-sky-300 border-sky-500/35',
  emerald: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
  amber: 'bg-amber-500/20 text-amber-300 border-amber-500/35',
  fuchsia: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/35',
  pink: 'bg-pink-500/20 text-pink-300 border-pink-500/35',
};

const SLOT_ICON = (slot: DayPhotoSlot) => {
  if (slot.accent === 'fuchsia') return <Sparkles className="w-3 h-3" />;
  if (slot.accent === 'pink') return <Cake className="w-3 h-3" />;
  if (slot.id === 'workout') return <Dumbbell className="w-3 h-3" />;
  return <Utensils className="w-3 h-3" />;
};

export const DayQuadrantCard: React.FC<DayQuadrantCardProps> = ({
  quadrant,
  dateLabel,
  onUploadSlotPhoto,
  onRemoveOccasionPhoto,
}) => {
  const [lightboxSlot, setLightboxSlot] = useState<DayPhotoSlot | null>(null);
  const slots: DayPhotoSlot[] = [
    quadrant.morning,
    quadrant.lunch,
    quadrant.diet,
    quadrant.workout,
  ];

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Day Photo Quadrant
        </span>
        {(quadrant.totalKcal > 0 || quadrant.waterMl > 0) && (
          <span className="font-mono-num text-[10px] font-semibold text-emerald-400">
            {quadrant.totalKcal > 0 ? `${quadrant.totalKcal} kcal · ${quadrant.totalProteinG}g P` : ''}
            {quadrant.waterMl > 0 ? `${quadrant.totalKcal > 0 ? ' · ' : ''}${(quadrant.waterMl / 1000).toFixed(1)}L` : ''}
          </span>
        )}
      </div>

      {/* 2×2 Photo Quadrant: Morning | Lunch | Diet/Dinner | Workout/Occasion */}
      <div className="grid grid-cols-2 gap-2">
        {slots.map((slot) => (
          <div
            key={slot.id}
            className={`group relative h-[92px] sm:h-[104px] rounded-xl overflow-hidden border transition ${
              slot.photoUrl
                ? 'bg-orbit-bg border-white/10'
                : 'bg-orbit-bg border-dashed border-white/15 hover:border-emerald-500/45'
            }`}
          >
            {slot.photoUrl ? (
              <button
                type="button"
                onClick={() => setLightboxSlot(slot)}
                aria-label={`Inspect ${slot.label} photo`}
                className="absolute inset-0 w-full h-full cursor-pointer"
              >
                <img
                  src={slot.photoUrl}
                  alt={`${slot.label}: ${slot.subtitle}`}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/35" />
              </button>
            ) : (
              slot.uploadTarget && (
                <label
                  aria-label={`Upload ${slot.label} photo`}
                  className="orbit-tap absolute inset-0 flex flex-col items-center justify-center p-2 pt-7 text-center gap-1 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-[10px] font-medium text-slate-400 truncate max-w-full">
                    {slot.subtitle || 'Tap to add photo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file && slot.uploadTarget) {
                        onUploadSlotPhoto(slot.uploadTarget, file);
                      }
                    }}
                  />
                </label>
              )
            )}

            {/* Top Label + Metric Chip */}
            <div className={`relative z-10 pointer-events-none p-1.5 flex items-center justify-between gap-1 ${slot.photoUrl ? 'dark-surface' : ''}`}>
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-bold border ${
                  slot.photoUrl
                    ? 'bg-black/55 text-white border-white/20 backdrop-blur-[2px]'
                    : ACCENT_CHIP[slot.accent]
                }`}
              >
                {SLOT_ICON(slot)}
                <span className="truncate">{slot.label}</span>
              </span>
              {slot.badgeText && (
                <span className="px-1.5 py-0.5 rounded bg-black/60 text-emerald-300 font-mono-num text-[9px] font-bold shrink-0">
                  {slot.badgeText}
                </span>
              )}
            </div>

            {/* Bottom Caption */}
            {slot.photoUrl && (
              <div className="dark-surface absolute bottom-1.5 left-1.5 right-1.5 z-10 flex items-end justify-between gap-1 pointer-events-none">
                <span className="text-[10px] font-semibold text-white truncate drop-shadow">
                  {slot.subtitle}
                </span>
              </div>
            )}

            {/* Touch-always-accessible change photo button when populated */}
            {slot.photoUrl && slot.uploadTarget && (
              <label
                title={`Change ${slot.label} photo`}
                className="orbit-tap absolute bottom-1.5 right-1.5 z-20 w-7 h-7 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center transition cursor-pointer"
              >
                <Camera className="w-3 h-3" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file && slot.uploadTarget) {
                      onUploadSlotPhoto(slot.uploadTarget, file);
                    }
                  }}
                />
              </label>
            )}
          </div>
        ))}
      </div>

      {/* Photo Lightbox Modal */}
      {lightboxSlot && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 orbit-backdrop-in"
          onClick={() => setLightboxSlot(null)}
        >
          <div
            role="dialog"
            aria-label={`${lightboxSlot.label} photo details`}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/10 overflow-hidden shadow-2xl pb-safe orbit-sheet-in"
          >
            <div className="dark-surface relative h-64 bg-black">
              <img
                src={lightboxSlot.photoUrl}
                alt={lightboxSlot.subtitle}
                className="w-full h-full object-contain"
              />
              <button
                type="button"
                onClick={() => setLightboxSlot(null)}
                aria-label="Close photo preview"
                className="absolute top-3 right-3 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-black/70 text-white hover:bg-rose-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    {dateLabel} · {lightboxSlot.label}
                  </div>
                  <h4 className="text-sm font-bold text-white">
                    {lightboxSlot.detailTitle || lightboxSlot.subtitle}
                  </h4>
                </div>
                {lightboxSlot.sourceKind === 'occasion' && onRemoveOccasionPhoto && (
                  <button
                    type="button"
                    onClick={() => {
                      onRemoveOccasionPhoto();
                      setLightboxSlot(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 text-[11px] font-semibold cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              {lightboxSlot.detailLines.length > 0 && (
                <ul className="space-y-1 pt-1 border-t border-white/8 text-xs text-slate-300">
                  {lightboxSlot.detailLines.map((line, i) => (
                    <li key={i} className="truncate">
                      • {line}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
