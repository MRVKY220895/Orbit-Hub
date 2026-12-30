import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Printer,
  Share2,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { compressImageFileToDataUrl } from '../../../../core/imageCompress';
import type {
  LifeGoal,
  VisionBoardConfig,
  VisionBoardItem,
  VisionBoardPreset,
  VisionBoardRatio,
  VisionQuoteStyle,
} from '../../types';
import {
  applyVisionPreset,
  buildVisionShareCaption,
  DEFAULT_VISION_CONFIG,
  ensureVisionPlacement,
  exportVisionBoardToPng,
  makeVisionId,
  VISION_RATIO_META,
} from './visionStudioUtils';
import { VisionRightRail, type VisionRailTab } from './VisionRightRail';

interface VisionBoardViewProps {
  items: VisionBoardItem[];
  goals: LifeGoal[];
  config?: VisionBoardConfig;
  onSaveItems: (next: VisionBoardItem[]) => void;
  onSaveConfig?: (next: VisionBoardConfig) => void;
}

const RATIO_CLASS: Record<VisionBoardRatio, string> = {
  '916': 'w-full max-w-[368px] aspect-[9/16]',
  '45': 'w-full max-w-[468px] aspect-[4/5]',
  a4: 'w-full max-w-[446px] aspect-[210/297]',
  '169': 'w-full max-w-[740px] aspect-[16/9]',
};

const FILTER_CSS: Record<string, string> = {
  warm: 'sepia(0.14) saturate(1.06) contrast(0.98)',
  soft: 'saturate(0.82) contrast(0.94) brightness(1.03)',
  bw: 'grayscale(1) contrast(1.06)',
  natural: 'none',
};

function quoteBoxStyle(style: VisionQuoteStyle = 'q-torn'): React.CSSProperties {
  switch (style) {
    case 'q-serif':
      return {
        background: '#F5EFE6',
        color: '#29231E',
        fontFamily: 'Georgia, serif',
        fontStyle: 'italic',
        boxShadow: '0 4px 14px rgba(0,0,0,0.1)',
      };
    case 'q-label':
      return {
        background: '#F7F2EA',
        color: '#1F1B18',
        fontFamily: 'Georgia, serif',
        fontWeight: 800,
        letterSpacing: '0.13em',
        textTransform: 'uppercase',
        boxShadow: '0 5px 14px rgba(0,0,0,0.16)',
      };
    case 'q-tape':
      return {
        background: '#8B7B68',
        color: '#FAF6F0',
        fontWeight: 700,
        boxShadow: '0 6px 16px rgba(0,0,0,0.2)',
      };
    case 'q-stamp':
      return {
        background: '#FFFFFF',
        color: '#1F4A3C',
        border: '1.5px solid #1F4A3C',
        fontFamily: 'ui-monospace, Menlo, monospace',
        fontWeight: 800,
        boxShadow: '0 5px 14px rgba(0,0,0,0.14)',
      };
    case 'q-1111':
      return {
        background: '#FAF7F2',
        color: '#29231E',
        fontFamily: 'Georgia, serif',
        border: '1px solid rgba(0,0,0,0.08)',
        flexDirection: 'column',
      };
    default:
      return {
        background: '#FCF9F2',
        color: '#2B2621',
        borderRadius: '10px 3px 12px 4px',
        border: '1px solid rgba(90,72,54,0.14)',
        boxShadow: '0 6px 16px rgba(0,0,0,0.18)',
      };
  }
}

export const VisionBoardView: React.FC<VisionBoardViewProps> = ({
  items,
  goals,
  config: configProp,
  onSaveItems,
  onSaveConfig,
}) => {
  const [localConfig, setLocalConfig] = useState<VisionBoardConfig>({
    ...DEFAULT_VISION_CONFIG,
    ...configProp,
  });
  const [railTab, setRailTab] = useState<VisionRailTab>('photos');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyUpload, setBusyUpload] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [dropHover, setDropHover] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<Array<{ items: VisionBoardItem[]; config: VisionBoardConfig }>>([]);

  const posterRef = useRef<HTMLDivElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (configProp) setLocalConfig({ ...DEFAULT_VISION_CONFIG, ...configProp });
  }, [configProp]);

  useEffect(() => {
    const onAfterPrint = () => document.body.classList.remove('orbit-printing-vision');
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('afterprint', onAfterPrint);
      document.body.classList.remove('orbit-printing-vision');
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2200);
  };

  const placedItems = useMemo(
    () => ensureVisionPlacement(items, localConfig.preset),
    [items, localConfig.preset]
  );
  const visibleItems = useMemo(
    () => placedItems.filter((i) => !i.hiddenFromBoard),
    [placedItems]
  );
  const photoCount = useMemo(
    () => placedItems.filter((i) => (i.kind ?? 'photo') === 'photo').length,
    [placedItems]
  );
  const goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);

  const pushUndo = () => {
    setUndoStack((prev) => [...prev.slice(-19), { items: placedItems, config: localConfig }]);
  };

  const commitConfig = (next: VisionBoardConfig) => {
    setLocalConfig(next);
    onSaveConfig?.(next);
  };

  const patchConfig = (patch: Partial<VisionBoardConfig>, saveUndo = false) => {
    if (saveUndo) pushUndo();
    commitConfig({ ...localConfig, ...patch });
  };

  const patchItem = (id: string, patch: Partial<VisionBoardItem>, saveUndo = false) => {
    if (saveUndo) pushUndo();
    onSaveItems(placedItems.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const maxZ = () => placedItems.reduce((m, i) => Math.max(m, i.zIndex ?? 2), 10);

  const handleUploadFiles = async (files: File[]) => {
    setBusyUpload(true);
    try {
      pushUndo();
      const added: VisionBoardItem[] = [];
      for (const file of files) {
        const compressed = await compressImageFileToDataUrl(file, {
          maxDim: 680,
          quality: 0.76,
        });
        added.push({
          id: makeVisionId('vis'),
          kind: 'photo',
          imageDataUrl: compressed.dataUrl,
          caption: file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Dream Vision',
          createdAt: new Date().toISOString(),
          hiddenFromBoard: false,
          frame: localConfig.preset === 'editorial' ? 'none' : 'cream',
          filter: localConfig.preset === 'editorial' ? 'soft' : 'warm',
          radius: localConfig.preset === 'editorial' ? 0 : 3,
        });
      }
      const next = ensureVisionPlacement([...placedItems, ...added], localConfig.preset);
      onSaveItems(next);
      flash(`Added ${added.length} photo${added.length === 1 ? '' : 's'} to board & library`);
    } finally {
      setBusyUpload(false);
    }
  };

  const handlePinPhoto = (item: VisionBoardItem, dropX = 24, dropY = 30) => {
    pushUndo();
    if (item.hiddenFromBoard) {
      onSaveItems(
        placedItems.map((p) =>
          p.id === item.id
            ? { ...p, hiddenFromBoard: false, x: dropX, y: dropY, zIndex: maxZ() + 2 }
            : p
        )
      );
      setSelectedId(item.id);
      flash(`Pinned "${item.caption}"`);
    } else {
      const copy: VisionBoardItem = {
        ...item,
        id: makeVisionId('vis'),
        x: Math.min(62, (item.x ?? dropX) + 5),
        y: Math.min(72, (item.y ?? dropY) + 5),
        zIndex: maxZ() + 2,
        frame: item.frame ?? 'polaroid',
        createdAt: new Date().toISOString(),
      };
      onSaveItems([...placedItems, copy]);
      setSelectedId(copy.id);
      flash(`Added copy of "${item.caption}"`);
    }
  };

  const handleAddQuote = (text: string, qStyle: VisionQuoteStyle, subText?: string) => {
    pushUndo();
    const id = makeVisionId('vq');
    const card: VisionBoardItem = {
      id,
      kind: 'quote',
      imageDataUrl: '',
      caption: text,
      subText,
      qStyle,
      x: 24,
      y: 36,
      w: 44,
      h: qStyle === 'q-1111' ? 14 : 8,
      rotation: localConfig.preset === 'editorial' ? 0 : -1.5,
      zIndex: maxZ() + 2,
      createdAt: new Date().toISOString(),
    };
    onSaveItems([...placedItems, card]);
    setSelectedId(id);
    flash('Quote card added');
  };

  const handleAddSticker = (emoji: string) => {
    pushUndo();
    const id = makeVisionId('vs');
    const card: VisionBoardItem = {
      id,
      kind: 'sticker',
      imageDataUrl: '',
      caption: emoji,
      x: 42,
      y: 38,
      w: 16,
      h: 11,
      rotation: -5,
      zIndex: maxZ() + 2,
      createdAt: new Date().toISOString(),
    };
    onSaveItems([...placedItems, card]);
    setSelectedId(id);
  };

  const handlePreset = (preset: VisionBoardPreset) => {
    pushUndo();
    const nextItems = applyVisionPreset(placedItems, preset);
    onSaveItems(nextItems);
    commitConfig({
      ...localConfig,
      preset,
      stampMode: preset === 'editorial' ? 'off' : preset === 'freeform' ? 'editorial' : 'bold',
      stampY: preset === 'editorial' ? 38 : 50,
    });
    setSelectedId(null);
    if (preset === 'freeform') {
      setRailTab('photos');
      flash('Blank canvas — drag photos from the right panel');
    }
  };

  const handleShuffle = () => {
    const photos = placedItems.filter((i) => (i.kind ?? 'photo') === 'photo');
    if (photos.length < 2) return;
    pushUndo();
    const slots = photos.map((p) => ({
      x: p.x,
      y: p.y,
      w: p.w,
      h: p.h,
      rotation: p.rotation,
      zIndex: p.zIndex,
    }));
    const rotated = [...slots.slice(1), slots[0]];
    const slotById = new Map(photos.map((p, idx) => [p.id, rotated[idx]]));
    onSaveItems(
      placedItems.map((it) => {
        const s = slotById.get(it.id);
        return s ? { ...it, ...s } : it;
      })
    );
    flash('Shuffled collage layout');
  };

  const handleUndo = () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) {
      flash('Nothing to undo');
      return;
    }
    setUndoStack((prev) => prev.slice(0, -1));
    onSaveItems(last.items);
    commitConfig(last.config);
    setSelectedId(null);
    flash('Undid last change');
  };

  const handlePrintA4 = () => {
    setSelectedId(null);
    const nextCfg: VisionBoardConfig = { ...localConfig, ratio: 'a4' };
    commitConfig(nextCfg);
    document.body.classList.add('orbit-printing-vision');
    window.setTimeout(() => {
      window.print();
    }, 180);
  };

  const handleDownloadPng = async () => {
    setExportBusy(true);
    try {
      const dataUrl = await exportVisionBoardToPng(placedItems, localConfig);
      const a = document.createElement('a');
      a.download = `orbit-vision-board-${localConfig.stampText || '2027'}-${localConfig.ratio}.png`;
      a.href = dataUrl;
      a.click();
      flash('Downloaded PNG poster');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExportBusy(false);
    }
  };

  const startPointerDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    item: VisionBoardItem,
    isResize: boolean
  ) => {
    e.stopPropagation();
    const poster = posterRef.current?.getBoundingClientRect();
    if (!poster) return;
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const sx = e.clientX;
    const sy = e.clientY;
    const ix = item.x ?? 10;
    const iy = item.y ?? 10;
    const iw = item.w ?? 36;
    const ih = item.h ?? 24;
    let moved = false;
    setSelectedId(item.id);

    const onMove = (ev: PointerEvent) => {
      const dxPct = ((ev.clientX - sx) / poster.width) * 100;
      const dyPct = ((ev.clientY - sy) / poster.height) * 100;
      if (!moved && (Math.abs(ev.clientX - sx) > 3 || Math.abs(ev.clientY - sy) > 3)) {
        pushUndo();
        moved = true;
      }
      if (!moved) return;
      if (isResize) {
        onSaveItems(
          placedItems.map((p) =>
            p.id === item.id
              ? {
                  ...p,
                  w: Math.max(10, Math.min(104, Math.round((iw + dxPct) * 10) / 10)),
                  h: Math.max(4, Math.min(104, Math.round((ih + dyPct) * 10) / 10)),
                }
              : p
          )
        );
      } else {
        onSaveItems(
          placedItems.map((p) =>
            p.id === item.id
              ? {
                  ...p,
                  x: Math.round((ix + dxPct) * 10) / 10,
                  y: Math.round((iy + dyPct) * 10) / 10,
                }
              : p
          )
        );
      }
    };

    const onUp = () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
    };
    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
  };

  const selectedItem = placedItems.find((i) => i.id === selectedId) || null;

  return (
    <div className="rounded-2xl border border-white/10 bg-orbit-card overflow-hidden">
      {/* Studio Topbar */}
      <div className="vision-no-print px-3 py-2 border-b border-white/8 flex flex-wrap items-center justify-between gap-2 bg-orbit-bg/60">
        <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-xl bg-orbit-card border border-white/10">
          {(
            [
              { id: 'scrapbook', label: 'Warm Scrapbook' },
              { id: 'editorial', label: 'Cream Editorial' },
              { id: 'freeform', label: 'Blank Canvas' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handlePreset(p.id)}
              className={`orbit-tap px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                localConfig.preset === p.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-orbit-card border border-white/10">
            {(['916', '45', 'a4', '169'] as VisionBoardRatio[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => patchConfig({ ratio: r })}
                className={`px-2 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap cursor-pointer transition ${
                  localConfig.ratio === r
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {VISION_RATIO_META[r].label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleUndo}
            title="Undo last change"
            className="orbit-tap px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 hover:border-emerald-500/45 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" /> Undo
          </button>
          <button
            type="button"
            onClick={handleShuffle}
            title="Shuffle collage slots"
            className="orbit-tap px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 hover:border-emerald-500/45 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" /> Shuffle
          </button>
          <button
            type="button"
            onClick={handlePrintA4}
            className="orbit-tap px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 hover:border-emerald-500/45 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="orbit-tap px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" /> Share / PNG
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Center Poster + Right Added Photos Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_328px] min-h-[540px]">
        {/* Center Canvas Stage */}
        <div
          className="p-3 sm:p-5 flex flex-col items-center gap-3 overflow-auto bg-orbit-bg"
          style={{
            backgroundImage: 'radial-gradient(rgba(148,163,184,0.16) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
          onClick={() => setSelectedId(null)}
        >
          <div className="vision-no-print w-full flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-400">
            <span>Drag to move · Corner dot to resize · Double-click quote to edit · Drop photos from right panel</span>
            <span className="font-mono-num">
              {visibleItems.filter((i) => (i.kind ?? 'photo') === 'photo').length} on board ·{' '}
              {VISION_RATIO_META[localConfig.ratio].label}
            </span>
          </div>

          {selectedItem && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="vision-no-print flex flex-wrap items-center gap-1 px-2 py-1 rounded-xl bg-orbit-card border border-emerald-500/35 shadow-lg text-[11px]"
            >
              <button
                type="button"
                onClick={() => setRailTab('inspect')}
                className="px-2 py-1 rounded-lg hover:bg-white/10 text-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <SlidersHorizontal className="w-3 h-3" /> Edit
              </button>
              <button
                type="button"
                onClick={() => patchItem(selectedItem.id, { zIndex: maxZ() + 2 }, true)}
                className="px-2 py-1 rounded-lg hover:bg-white/10 text-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowUp className="w-3 h-3" /> Front
              </button>
              <button
                type="button"
                onClick={() =>
                  patchItem(selectedItem.id, { zIndex: Math.max(1, (selectedItem.zIndex ?? 2) - 4) }, true)
                }
                className="px-2 py-1 rounded-lg hover:bg-white/10 text-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowDown className="w-3 h-3" /> Back
              </button>
              {(selectedItem.kind ?? 'photo') === 'photo' && (
                <button
                  type="button"
                  onClick={() => handlePinPhoto(selectedItem)}
                  className="px-2 py-1 rounded-lg hover:bg-white/10 text-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Dup
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  pushUndo();
                  if ((selectedItem.kind ?? 'photo') === 'photo') {
                    patchItem(selectedItem.id, { hiddenFromBoard: true });
                  } else {
                    onSaveItems(placedItems.filter((x) => x.id !== selectedItem.id));
                  }
                  setSelectedId(null);
                }}
                aria-label="Remove selected item"
                className="px-2 py-1 rounded-lg hover:bg-rose-500/20 text-rose-400 font-semibold cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Print Marks Wrap + Poster */}
          <div className="relative p-2 w-full flex justify-center">
            <div
              ref={posterRef}
              onDragOver={(e) => {
                e.preventDefault();
                setDropHover(true);
              }}
              onDragLeave={() => setDropHover(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDropHover(false);
                const id = e.dataTransfer.getData('text/vision-id');
                const lib = placedItems.find((x) => x.id === id);
                if (!lib || !posterRef.current) return;
                const r = posterRef.current.getBoundingClientRect();
                const dropX = Math.max(-2, Math.min(72, Math.round(((e.clientX - r.left) / r.width) * 100 - 18)));
                const dropY = Math.max(-2, Math.min(78, Math.round(((e.clientY - r.top) / r.height) * 100 - 12)));
                handlePinPhoto(lib, dropX, dropY);
              }}
              style={{ backgroundColor: localConfig.bgColor }}
              className={`vision-print-poster relative overflow-hidden rounded-xl shadow-[0_20px_54px_rgba(0,0,0,0.22)] border border-black/10 select-none transition-all ${
                RATIO_CLASS[localConfig.ratio]
              } ${dropHover ? 'ring-4 ring-dashed ring-emerald-500' : ''}`}
            >
              {/* Subtle A4 Crop Marks */}
              {(localConfig.showPrintMarks || localConfig.ratio === 'a4') && (
                <>
                  <span className="vision-no-print pointer-events-none absolute top-1 left-1 w-3 h-3 border-t border-l border-slate-500/70 z-40" />
                  <span className="vision-no-print pointer-events-none absolute top-1 right-1 w-3 h-3 border-t border-r border-slate-500/70 z-40" />
                  <span className="vision-no-print pointer-events-none absolute bottom-1 left-1 w-3 h-3 border-b border-l border-slate-500/70 z-40" />
                  <span className="vision-no-print pointer-events-none absolute bottom-1 right-1 w-3 h-3 border-b border-r border-slate-500/70 z-40" />
                </>
              )}

              {visibleItems.length === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-600">
                  <p className="text-sm font-bold">Your Vision Canvas is ready</p>
                  <p className="text-[11px] mt-1 max-w-[220px]">
                    Upload photos in the right panel, drag them onto this poster, or tap Quotes to layer affirmations.
                  </p>
                </div>
              )}

              {visibleItems.map((item) => {
                const isSelected = selectedId === item.id;
                const kind = item.kind ?? 'photo';
                const linkedGoal = item.goalId ? goalMap.get(item.goalId) : undefined;
                return (
                  <div
                    key={item.id}
                    onPointerDown={(e) => startPointerDrag(e, item, false)}
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(item.id);
                      setRailTab('inspect');
                    }}
                    style={{
                      left: `${item.x ?? 10}%`,
                      top: `${item.y ?? 10}%`,
                      width: `${item.w ?? 36}%`,
                      height: `${item.h ?? 24}%`,
                      transform: `rotate(${item.rotation ?? 0}deg)`,
                      zIndex: isSelected ? 95 : item.zIndex ?? 2,
                    }}
                    className={`group absolute cursor-grab active:cursor-grabbing touch-none ${
                      isSelected ? 'ring-2 ring-emerald-500 ring-offset-1' : ''
                    }`}
                  >
                    {kind === 'photo' && (
                      <div
                        style={{
                          borderRadius: `${item.radius ?? 0}px`,
                          padding: item.frame === 'polaroid' ? '5px 5px 18px' : undefined,
                          backgroundColor: item.frame === 'polaroid' ? '#FFFDF8' : undefined,
                          border:
                            item.frame === 'cream'
                              ? '2.5px solid rgba(255,252,246,0.94)'
                              : undefined,
                          boxShadow:
                            item.frame === 'none'
                              ? undefined
                              : '0 8px 22px rgba(0,0,0,0.2)',
                        }}
                        className="relative w-full h-full overflow-hidden"
                      >
                        <img
                          loading="lazy"
                          decoding="async"
                          src={item.imageDataUrl}
                          alt={item.caption}
                          style={{ filter: FILTER_CSS[item.filter ?? 'natural'] || 'none' }}
                          className="w-full h-full object-cover pointer-events-none"
                        />
                        {item.frame === 'polaroid' && (
                          <div className="absolute left-1.5 right-1.5 bottom-0.5 text-[9px] font-bold text-[#362E28] text-center truncate">
                            {item.caption}
                          </div>
                        )}
                        {linkedGoal && (
                          <div className="vision-no-print absolute inset-x-1 bottom-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-[9px] font-bold flex items-center justify-between gap-1 opacity-0 group-hover:opacity-100 transition pointer-events-none">
                            <span className="truncate">{linkedGoal.title}</span>
                            <span className="font-mono-num shrink-0">{linkedGoal.progressPct}%</span>
                          </div>
                        )}
                      </div>
                    )}

                    {kind === 'quote' && (
                      <div
                        style={quoteBoxStyle(item.qStyle)}
                        className="w-full h-full px-2 py-1 flex items-center justify-center text-center leading-tight overflow-hidden"
                      >
                        {item.qStyle === 'q-1111' ? (
                          <>
                            <span className="text-xl font-medium tracking-wider">{item.caption}</span>
                            <span className="text-[9px] opacity-75">{item.subText || 'Everything aligns in time.'}</span>
                          </>
                        ) : (
                          <span className="text-[11px]">{item.caption}</span>
                        )}
                      </div>
                    )}

                    {kind === 'sticker' && (
                      <div className="w-full h-full flex items-center justify-center text-4xl drop-shadow">
                        {item.caption}
                      </div>
                    )}

                    {isSelected && (
                      <div
                        onPointerDown={(e) => startPointerDrag(e, item, true)}
                        className="vision-no-print absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white cursor-nwse-resize shadow"
                      />
                    )}
                  </div>
                );
              })}

              {/* Centerpiece Year Stamp (only shown once at least 1 photo/quote is placed so empty state stays clean) */}
              {visibleItems.length > 0 && localConfig.stampMode !== 'off' && localConfig.stampText.trim() && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId('__stamp__');
                    setRailTab('inspect');
                  }}
                  style={{
                    top: `${localConfig.stampY}%`,
                    fontSize: `${Math.round(localConfig.stampSize * 0.9)}px`,
                    ...(localConfig.stampMode === 'editorial'
                      ? {
                          fontFamily: 'Georgia, serif',
                          color: '#1F1B18',
                          background: 'rgba(250,246,239,0.9)',
                          padding: '6px 18px',
                          border: '1px solid rgba(30,28,25,0.14)',
                          boxShadow: '0 10px 26px rgba(0,0,0,0.15)',
                        }
                      : localConfig.stampMode === 'glass'
                      ? {
                          color: '#FFFFFF',
                          background: 'rgba(15,23,42,0.34)',
                          backdropFilter: 'blur(10px)',
                          padding: '6px 20px',
                          borderRadius: '18px',
                          border: '1px solid rgba(255,255,255,0.3)',
                        }
                      : {
                          color: '#FFFFFF',
                          textShadow: '0 10px 28px rgba(0,0,0,0.45), 0 2px 6px rgba(0,0,0,0.3)',
                        }),
                  }}
                  className={`dark-surface absolute left-1/2 -translate-x-1/2 -translate-y-1/2 z-[80] font-black leading-none tracking-tight cursor-pointer ${
                    selectedId === '__stamp__' ? 'ring-2 ring-dashed ring-emerald-500 rounded-xl' : ''
                  }`}
                >
                  {localConfig.stampText}
                </button>
              )}
            </div>
          </div>

          {notice && (
            <div className="vision-no-print px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-semibold">
              {notice}
            </div>
          )}
        </div>

        {/* Right Sidebar: Added Photos Library, Quotes & Stickers, Edit Inspector */}
        <VisionRightRail
          railTab={railTab}
          onChangeRailTab={setRailTab}
          items={placedItems}
          goals={goals}
          config={localConfig}
          selectedId={selectedId}
          busyUpload={busyUpload}
          onUploadFiles={(files) => void handleUploadFiles(files)}
          onPinPhoto={(item) => handlePinPhoto(item)}
          onDeletePhotoForever={(id) => {
            pushUndo();
            onSaveItems(placedItems.filter((x) => x.id !== id));
            if (selectedId === id) setSelectedId(null);
            flash('Deleted photo from library');
          }}
          onAddQuote={handleAddQuote}
          onAddSticker={handleAddSticker}
          onPatchItem={patchItem}
          onRemoveFromBoard={(id) => {
            pushUndo();
            const target = placedItems.find((x) => x.id === id);
            if (!target) return;
            if ((target.kind ?? 'photo') === 'photo') {
              patchItem(id, { hiddenFromBoard: true });
            } else {
              onSaveItems(placedItems.filter((x) => x.id !== id));
            }
            setSelectedId(null);
          }}
          onBringFront={(id) => patchItem(id, { zIndex: maxZ() + 2 }, true)}
          onSendBack={(id) => {
            const cur = placedItems.find((x) => x.id === id);
            patchItem(id, { zIndex: Math.max(1, (cur?.zIndex ?? 2) - 4) }, true);
          }}
          onSelectItem={(id) => {
            setSelectedId(id);
            if (id) setRailTab('inspect');
          }}
          onPatchConfig={patchConfig}
          onPrintA4={handlePrintA4}
          onDownloadPng={() => void handleDownloadPng()}
        />
      </div>

      {/* Share / PNG Export Modal */}
      {shareOpen && (
        <div
          className="vision-no-print fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 orbit-sheet-fade"
          onClick={() => setShareOpen(false)}
        >
          <div
            role="dialog"
            aria-label="Share Vision Board"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/12 p-5 pb-safe space-y-4 shadow-2xl orbit-enter-soft"
          >
            <div className="sm:hidden flex justify-center -mt-2 mb-1">
              <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
            </div>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">Share &amp; Print Vision Board</h3>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                aria-label="Close share modal"
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Export your collage as a clean high-resolution PNG poster, print directly on A4 paper, or share with friends (linked Life Goal hover badges stay hidden).
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={exportBusy}
                onClick={() => void handleDownloadPng()}
                className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" /> {exportBusy ? 'Rendering...' : 'Download PNG'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShareOpen(false);
                  handlePrintA4();
                }}
                className="py-2.5 px-3 rounded-xl bg-orbit-bg border border-white/12 hover:border-emerald-500/45 text-xs font-bold text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print A4 Poster
              </button>
              <button
                type="button"
                onClick={() => {
                  const text = buildVisionShareCaption(localConfig, photoCount);
                  navigator.clipboard?.writeText(text).catch(() => {});
                  flash('Copied share caption!');
                }}
                className="py-2.5 px-3 rounded-xl bg-orbit-bg border border-white/12 hover:border-emerald-500/45 text-xs font-bold text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Caption
              </button>
              <button
                type="button"
                onClick={async () => {
                  const text = buildVisionShareCaption(localConfig, photoCount);
                  if (navigator.share) {
                    try {
                      await navigator.share({ title: `${localConfig.stampText} Vision Board`, text });
                    } catch {
                      // user dismissed
                    }
                  } else {
                    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
                  }
                }}
                className="py-2.5 px-3 rounded-xl bg-orbit-bg border border-white/12 hover:border-emerald-500/45 text-xs font-bold text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" /> Share / WhatsApp
              </button>
            </div>
            <div className="px-3 py-2 rounded-xl bg-orbit-bg text-[11px] text-slate-400 font-mono-num">
              Format: {VISION_RATIO_META[localConfig.ratio].desc}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
