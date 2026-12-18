import React, { useState, useEffect } from 'react';
import { X, RotateCcw } from 'lucide-react';
import { COLOR_CATALOG, ICON_CATALOG } from '../icons';
import type { CustomIconConfig } from '../types';

interface IconPickerModalProps {
  isOpen: boolean;
  targetType: 'account' | 'category';
  targetName: string;
  current?: CustomIconConfig;
  onClose: () => void;
  onSave: (config: CustomIconConfig | null) => void;
}

export const IconPickerModal: React.FC<IconPickerModalProps> = ({
  isOpen,
  targetType,
  targetName,
  current,
  onClose,
  onSave,
}) => {
  const [iconKey, setIconKey] = useState(current?.iconKey || 'wallet');
  const [colorKey, setColorKey] = useState(current?.colorKey || 'emerald');

  useEffect(() => {
    if (isOpen) {
      setIconKey(current?.iconKey || (targetType === 'account' ? 'bank' : 'tag'));
      setColorKey(current?.colorKey || 'emerald');
    }
  }, [isOpen, current, targetType]);

  if (!isOpen) return null;

  const selectedColor = COLOR_CATALOG[colorKey] || COLOR_CATALOG.emerald;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-orbit-card border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: selectedColor.bgRgba, color: selectedColor.hex }}
            >
              {ICON_CATALOG[iconKey]?.('w-4 h-4')}
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white truncate">
                Change Icon — {targetName}
              </h2>
              <p className="text-[11px] text-slate-400 capitalize">
                Customize {targetType} icon & accent color
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Color Picker */}
          <div>
            <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-2">
              Accent Color
            </label>
            <div className="flex flex-wrap gap-2">
              {Object.entries(COLOR_CATALOG).map(([key, c]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setColorKey(key)}
                  title={c.label}
                  className={`w-8 h-8 rounded-xl flex items-center justify-center border-2 transition ${
                    colorKey === key ? 'border-white scale-110' : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          {/* Icon Grid */}
          <div>
            <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-2">
              Choose Icon
            </label>
            <div className="grid grid-cols-7 sm:grid-cols-8 gap-2">
              {Object.entries(ICON_CATALOG).map(([key, render]) => {
                const active = iconKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setIconKey(key)}
                    title={key}
                    className={`h-10 rounded-xl flex items-center justify-center border transition ${
                      active
                        ? 'border-emerald-500 scale-105'
                        : 'border-white/8 bg-orbit-bg text-slate-400 hover:text-white hover:border-white/20'
                    }`}
                    style={
                      active
                        ? { backgroundColor: selectedColor.bgRgba, color: selectedColor.hex }
                        : undefined
                    }
                  >
                    {render('w-4 h-4')}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/6">
            <button
              type="button"
              onClick={() => {
                onSave(null);
                onClose();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-white/5 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Default
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-white/5 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSave({ iconKey, colorKey });
                  onClose();
                }}
                className="px-5 py-2 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition"
              >
                Apply Icon
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
