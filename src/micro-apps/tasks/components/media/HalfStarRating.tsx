import React from 'react';
import { Star } from 'lucide-react';

interface HalfStarRatingProps {
  value: number;
  onChange?: (val: number) => void;
  size?: 'sm' | 'md';
  showNumeric?: boolean;
}

export const HalfStarRating: React.FC<HalfStarRatingProps> = ({
  value,
  onChange,
  size = 'md',
  showNumeric = true,
}) => {
  const dim = size === 'sm' ? 'w-3.5 h-3.5' : 'w-5 h-5';
  return (
    <div
      className="inline-flex items-center gap-0.5"
      title={onChange ? `Rating: ${value ? `${value.toFixed(1)}/5` : 'Unrated'} (left half = .5)` : `${value.toFixed(1)} / 5`}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const isFull = value >= star;
        const isHalf = !isFull && value >= star - 0.5;
        return (
          <div key={star} className={`relative ${dim} shrink-0`}>
            <Star className={`${dim} text-slate-600`} />
            {isFull && (
              <Star className={`${dim} text-amber-400 fill-amber-400 absolute inset-0 pointer-events-none`} />
            )}
            {isHalf && (
              <div className="absolute inset-0 overflow-hidden w-1/2 pointer-events-none">
                <Star className={`${dim} text-amber-400 fill-amber-400`} />
              </div>
            )}
            {onChange && (
              <>
                <button
                  type="button"
                  onClick={() => onChange(value === star - 0.5 ? 0 : star - 0.5)}
                  className="absolute inset-y-0 left-0 w-1/2 cursor-pointer"
                  aria-label={`Rate ${star - 0.5} stars`}
                />
                <button
                  type="button"
                  onClick={() => onChange(value === star ? 0 : star)}
                  className="absolute inset-y-0 right-0 w-1/2 cursor-pointer"
                  aria-label={`Rate ${star} stars`}
                />
              </>
            )}
          </div>
        );
      })}
      {showNumeric && (
        <span className="ml-1.5 text-[11px] font-mono-num font-bold text-amber-300">
          {value > 0 ? `${value.toFixed(1)} / 5` : 'Unrated'}
        </span>
      )}
    </div>
  );
};
