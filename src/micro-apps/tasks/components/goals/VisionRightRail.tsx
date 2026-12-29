import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Plus,
  Printer,
  Download,
  Trash2,
  X,
} from 'lucide-react';
import type {
  LifeGoal,
  VisionBoardConfig,
  VisionBoardItem,
  VisionBoardStampMode,
  VisionItemFilter,
  VisionItemFrame,
  VisionQuoteStyle,
} from '../../types';
import {
  VISION_BG_SWATCHES,
  VISION_QUOTE_PRESETS,
  VISION_STICKERS,
} from './visionStudioUtils';

export type VisionRailTab = 'photos' | 'quotes' | 'inspect';

interface VisionRightRailProps {
  railTab: VisionRailTab;
  onChangeRailTab: (tab: VisionRailTab) => void;
  items: VisionBoardItem[];
  goals: LifeGoal[];
  config: VisionBoardConfig;
  selectedId: string | null;
  busyUpload: boolean;
  onUploadFiles: (files: File[]) => void;
  onPinPhoto: (item: VisionBoardItem) => void;
  onDeletePhotoForever: (id: string) => void;
  onAddQuote: (text: string, qStyle: VisionQuoteStyle, subText?: string) => void;
  onAddSticker: (emoji: string) => void;
  onPatchItem: (id: string, patch: Partial<VisionBoardItem>, pushUndo?: boolean) => void;
  onRemoveFromBoard: (id: string) => void;
  onBringFront: (id: string) => void;
  onSendBack: (id: string) => void;
  onSelectItem: (id: string | null) => void;
  onPatchConfig: (patch: Partial<VisionBoardConfig>, pushUndo?: boolean) => void;
  onPrintA4: () => void;
  onDownloadPng: () => void;
}

const QUOTE_STYLE_OPTIONS: Array<{ value: VisionQuoteStyle; label: string }> = [
  { value: 'q-torn', label: 'Torn Paper' },
  { value: 'q-serif', label: 'Cream Serif' },
  { value: 'q-label', label: 'Bold Label' },
  { value: 'q-tape', label: 'Kraft Tape' },
  { value: 'q-stamp', label: 'Stamp Badge' },
  { value: 'q-1111', label: '11:11 Note' },
];

export const VisionRightRail: React.FC<VisionRightRailProps> = ({
  railTab,
  onChangeRailTab,
  items,
  goals,
  config,
  selectedId,
  busyUpload,
  onUploadFiles,
  onPinPhoto,
  onDeletePhotoForever,
  onAddQuote,
  onAddSticker,
  onPatchItem,
  onRemoveFromBoard,
  onBringFront,
  onSendBack,
  onSelectItem,
  onPatchConfig,
  onPrintA4,
  onDownloadPng,
}) => {
  const [newQuote, setNewQuote] = useState('');
  const [newQuoteStyle, setNewQuoteStyle] = useState<VisionQuoteStyle>('q-torn');

  const photos = items.filter((i) => (i.kind ?? 'photo') === 'photo');
  const onBoardCount = photos.filter((p) => !p.hiddenFromBoard).length;
  const selected = items.find((i) => i.id === selectedId) || null;
  const goalMap = new Map(goals.map((g) => [g.id, g.title]));

  return (
    <aside
      aria-label="Added Photos and Editor"
      className="vision-no-print flex flex-col min-h-0 rounded-2xl lg:rounded-none lg:rounded-r-2xl bg-orbit-card border border-white/10 lg:border-l lg:border-t-0 lg:border-r-0 lg:border-b-0 overflow-hidden"
    >
      {/* 3 crisp rail tabs */}
      <div className="grid grid-cols-3 gap-1 p-2 border-b border-white/8">
        {(
          [
            { id: 'photos', label: `Photos (${photos.length})` },
            { id: 'quotes', label: 'Quotes' },
            { id: 'inspect', label: 'Edit' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChangeRailTab(t.id)}
            className={`orbit-tap py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
              railTab === t.id
                ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-500/35'
                : 'text-slate-400 hover:text-white border border-transparent'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Scrollable Rail Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3 max-h-[56vh] lg:max-h-[600px]">
        {railTab === 'photos' && (
          <>
            <label className="w-full py-2.5 px-3 rounded-xl border border-dashed border-emerald-500/45 bg-emerald-500/10 hover:bg-emerald-500/18 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition">
              <ImagePlus className="w-3.5 h-3.5" />
              {busyUpload ? 'Compressing...' : '+ Upload Photos (multi-select)'}
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={busyUpload}
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  e.target.value = '';
                  if (files.length > 0) onUploadFiles(files);
                }}
              />
            </label>

            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <span>Added Photos · Drag to Board</span>
              <span className="font-mono-num">
                {onBoardCount}/{photos.length} used
              </span>
            </div>

            {photos.length === 0 ? (
              <div className="p-5 rounded-xl bg-orbit-bg border border-dashed border-white/10 text-center space-y-1 text-slate-400">
                <p className="text-xs font-semibold text-white">No photos yet</p>
                <p className="text-[11px]">Upload multiple photos above — they stay saved here ready to pin or drag onto the poster.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {photos.map((p) => {
                  const isOnBoard = !p.hiddenFromBoard;
                  const goalLabel = p.goalId ? goalMap.get(p.goalId) : undefined;
                  return (
                    <div
                      key={p.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('text/vision-id', p.id)}
                      className={`rounded-xl overflow-hidden bg-orbit-bg border transition cursor-grab active:cursor-grabbing ${
                        selectedId === p.id
                          ? 'border-emerald-500 ring-1 ring-emerald-500/35'
                          : isOnBoard
                          ? 'border-emerald-500/30'
                          : 'border-white/10 hover:border-white/25'
                      }`}
                      onClick={() => {
                        onSelectItem(p.id);
                      }}
                    >
                      <div className="relative aspect-[4/3] overflow-hidden bg-slate-900/30">
                        <img
                          loading="lazy"
                          decoding="async"
                          src={p.imageDataUrl}
                          alt={p.caption}
                          className="w-full h-full object-cover"
                        />
                        <span
                          className={`absolute top-1 left-1 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold ${
                            isOnBoard
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-black/70 text-white'
                          }`}
                        >
                          {isOnBoard ? 'On board' : 'Saved'}
                        </span>
                        <button
                          type="button"
                          aria-label="Delete vision photo"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeletePhotoForever(p.id);
                          }}
                          className="absolute top-1 right-1 w-5 h-5 rounded-md bg-black/65 hover:bg-rose-500 text-white flex items-center justify-center cursor-pointer transition"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="p-1.5 space-y-1">
                        <div className="text-[10.5px] font-bold text-white truncate">{p.caption}</div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[9.5px] text-slate-400 truncate">
                            {goalLabel || 'No goal'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPinPhoto(p);
                            }}
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                              isOnBoard
                                ? 'bg-orbit-card border border-white/12 text-slate-200 hover:border-emerald-500/45'
                                : 'bg-emerald-500 text-slate-950'
                            }`}
                          >
                            {isOnBoard ? '+ Add' : '+ Pin'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-2.5 border-t border-white/8 space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Board Background
              </span>
              <div className="flex flex-wrap gap-1.5">
                {VISION_BG_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Set board background ${c}`}
                    onClick={() => onPatchConfig({ bgColor: c }, true)}
                    style={{ backgroundColor: c }}
                    className={`w-6 h-6 rounded-lg border border-white/25 cursor-pointer transition ${
                      config.bgColor === c ? 'ring-2 ring-emerald-500 ring-offset-1 ring-offset-orbit-card' : ''
                    }`}
                  />
                ))}
              </div>
            </div>
          </>
        )}

        {railTab === 'quotes' && (
          <>
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Add Custom Affirmation
              </label>
              <textarea
                rows={2}
                value={newQuote}
                onChange={(e) => setNewQuote(e.target.value)}
                placeholder="Write a quote, mantra, or goal..."
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none resize-none"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  aria-label="Quote card style"
                  value={newQuoteStyle}
                  onChange={(e) => setNewQuoteStyle(e.target.value as VisionQuoteStyle)}
                  className="px-2 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-slate-200 cursor-pointer"
                >
                  {QUOTE_STYLE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const txt = newQuote.trim();
                    if (!txt) return;
                    onAddQuote(
                      txt,
                      newQuoteStyle,
                      newQuoteStyle === 'q-1111' ? 'Everything aligns in time.' : undefined
                    );
                    setNewQuote('');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Curated Quotes (1-Tap)
              </span>
              <div className="space-y-1.5">
                {VISION_QUOTE_PRESETS.map((q) => (
                  <button
                    key={q.text}
                    type="button"
                    onClick={() => onAddQuote(q.text, q.qStyle, q.subText)}
                    className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/8 hover:border-emerald-500/45 text-left text-[11px] text-slate-200 flex items-center justify-between gap-2 cursor-pointer transition"
                  >
                    <span className="truncate">{q.text}</span>
                    <Plus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Cutout Stickers
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {VISION_STICKERS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => onAddSticker(em)}
                    className="py-2 rounded-xl bg-orbit-bg border border-white/8 hover:border-emerald-500/45 text-lg cursor-pointer transition"
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {railTab === 'inspect' && (
          <>
            {selectedId === '__stamp__' || !selected ? (
              <div className="space-y-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Centerpiece Year Stamp & Print
                </span>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Stamp Text</label>
                  <input
                    type="text"
                    value={config.stampText}
                    onChange={(e) => onPatchConfig({ stampText: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500/60"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Style</label>
                  <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-orbit-bg border border-white/8">
                    {(['bold', 'editorial', 'glass', 'off'] as VisionBoardStampMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onPatchConfig({ stampMode: m }, true)}
                        className={`py-1 rounded text-[10px] font-bold capitalize cursor-pointer ${
                          config.stampMode === m
                            ? 'bg-emerald-500 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
                    <span>Size</span>
                    <span className="font-mono-num">{config.stampSize}px</span>
                  </label>
                  <input
                    type="range"
                    min={36}
                    max={116}
                    value={config.stampSize}
                    onChange={(e) => onPatchConfig({ stampSize: Number(e.target.value) })}
                    className="w-full accent-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
                    <span>Vertical Position</span>
                    <span className="font-mono-num">{config.stampY}%</span>
                  </label>
                  <input
                    type="range"
                    min={12}
                    max={88}
                    value={config.stampY}
                    onChange={(e) => onPatchConfig({ stampY: Number(e.target.value) })}
                    className="w-full accent-emerald-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-[10px] font-bold text-slate-400 uppercase">Paper Background</span>
                  <div className="flex flex-wrap gap-1.5">
                    {VISION_BG_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Set board background ${c}`}
                        onClick={() => onPatchConfig({ bgColor: c }, true)}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-lg border border-white/25 cursor-pointer ${
                          config.bgColor === c ? 'ring-2 ring-emerald-500 ring-offset-1 ring-offset-orbit-card' : ''
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={config.showPrintMarks}
                    onChange={(e) => onPatchConfig({ showPrintMarks: e.target.checked })}
                    className="accent-emerald-500"
                  />
                  Show A4 Print Crop Marks
                </label>
                <p className="text-[10.5px] text-slate-400 leading-relaxed">
                  Click any photo, quote, or sticker on the poster to adjust caption, linked goal, frame, filter, tilt, size, and layering.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Edit {(selected.kind ?? 'photo') === 'photo' ? 'Photo' : selected.kind === 'quote' ? 'Quote' : 'Sticker'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectItem(null)}
                    className="px-2 py-0.5 rounded bg-orbit-bg border border-white/10 text-[10px] font-bold text-slate-200 cursor-pointer"
                  >
                    Board
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    {(selected.kind ?? 'photo') === 'photo' ? 'Caption' : 'Text'}
                  </label>
                  <textarea
                    rows={2}
                    value={selected.caption}
                    onChange={(e) => onPatchItem(selected.id, { caption: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500/60 resize-none"
                  />
                </div>

                {(selected.kind ?? 'photo') === 'photo' && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase">Linked Life Goal</label>
                      <select
                        value={selected.goalId || ''}
                        onChange={(e) => onPatchItem(selected.id, { goalId: e.target.value || undefined }, true)}
                        className="w-full px-2 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-slate-200 cursor-pointer"
                      >
                        <option value="">No linked goal</option>
                        {goals.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Frame</label>
                        <select
                          value={selected.frame ?? 'cream'}
                          onChange={(e) =>
                            onPatchItem(selected.id, { frame: e.target.value as VisionItemFrame }, true)
                          }
                          className="w-full px-2 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-slate-200 cursor-pointer"
                        >
                          <option value="cream">Cream Edge</option>
                          <option value="polaroid">Polaroid</option>
                          <option value="none">Borderless</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Filter</label>
                        <select
                          value={selected.filter ?? 'warm'}
                          onChange={(e) =>
                            onPatchItem(selected.id, { filter: e.target.value as VisionItemFilter }, true)
                          }
                          className="w-full px-2 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-slate-200 cursor-pointer"
                        >
                          <option value="natural">Natural</option>
                          <option value="warm">Warm Film</option>
                          <option value="soft">Cream Soft</option>
                          <option value="bw">Mono B&amp;W</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {selected.kind === 'quote' && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Paper Style</label>
                    <select
                      value={selected.qStyle ?? 'q-torn'}
                      onChange={(e) =>
                        onPatchItem(selected.id, { qStyle: e.target.value as VisionQuoteStyle }, true)
                      }
                      className="w-full px-2 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-slate-200 cursor-pointer"
                    >
                      {QUOTE_STYLE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
                    <span>Rotation</span>
                    <span className="font-mono-num">{selected.rotation ?? 0}°</span>
                  </label>
                  <input
                    type="range"
                    min={-18}
                    max={18}
                    step={0.5}
                    value={selected.rotation ?? 0}
                    onChange={(e) => onPatchItem(selected.id, { rotation: Number(e.target.value) })}
                    className="w-full accent-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
                      <span>Width</span>
                      <span className="font-mono-num">{Math.round(selected.w ?? 36)}%</span>
                    </label>
                    <input
                      type="range"
                      min={12}
                      max={102}
                      value={Math.round(selected.w ?? 36)}
                      onChange={(e) => onPatchItem(selected.id, { w: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
                      <span>Height</span>
                      <span className="font-mono-num">{Math.round(selected.h ?? 24)}%</span>
                    </label>
                    <input
                      type="range"
                      min={4}
                      max={102}
                      value={Math.round(selected.h ?? 24)}
                      onChange={(e) => onPatchItem(selected.id, { h: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                </div>

                {(selected.kind ?? 'photo') === 'photo' && (
                  <div className="space-y-1">
                    <label className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
                      <span>Corner Radius</span>
                      <span className="font-mono-num">{selected.radius ?? 0}px</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={28}
                      value={selected.radius ?? 0}
                      onChange={(e) => onPatchItem(selected.id, { radius: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onBringFront(selected.id)}
                    className="py-1.5 rounded-lg bg-orbit-bg border border-white/10 hover:border-emerald-500/45 text-[11px] font-semibold text-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ArrowUp className="w-3 h-3" /> Front
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendBack(selected.id)}
                    className="py-1.5 rounded-lg bg-orbit-bg border border-white/10 hover:border-emerald-500/45 text-[11px] font-semibold text-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ArrowDown className="w-3 h-3" /> Back
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onRemoveFromBoard(selected.id)}
                  className="w-full py-2 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {(selected.kind ?? 'photo') === 'photo'
                    ? 'Remove from Board (Keep in Photos)'
                    : 'Delete from Board'}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Pinned Print & Save PNG footer */}
      <div className="p-2.5 border-t border-white/8 bg-orbit-bg grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onPrintA4}
          className="orbit-tap py-2 px-2 rounded-xl bg-orbit-card border border-white/12 hover:border-emerald-500/45 text-xs font-bold text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" /> Print A4
        </button>
        <button
          type="button"
          onClick={onDownloadPng}
          className="orbit-tap py-2 px-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> Save PNG
        </button>
      </div>
    </aside>
  );
};
