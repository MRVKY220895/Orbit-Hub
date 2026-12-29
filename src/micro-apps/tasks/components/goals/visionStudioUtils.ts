import type {
  VisionBoardConfig,
  VisionBoardItem,
  VisionBoardPreset,
  VisionBoardRatio,
  VisionQuoteStyle,
} from '../../types';

export const DEFAULT_VISION_CONFIG: VisionBoardConfig = {
  ratio: '916',
  preset: 'scrapbook',
  bgColor: '#F4EFE7',
  stampText: String(new Date().getFullYear() + 1),
  stampMode: 'bold',
  stampSize: 78,
  stampY: 50,
  showPrintMarks: false,
};

export const VISION_BG_SWATCHES = ['#F4EFE7', '#FFFFFF', '#EAE2D5', '#E5ECE7', '#13161C', '#07162B'];

export const VISION_QUOTE_PRESETS: Array<{ text: string; qStyle: VisionQuoteStyle; subText?: string }> = [
  { text: '11:11', qStyle: 'q-1111', subText: 'Everything aligns in time.' },
  { text: 'I ALWAYS WIN', qStyle: 'q-label' },
  { text: '1% better, everyday', qStyle: 'q-torn' },
  { text: 'fall in love with taking care of yourself.', qStyle: 'q-serif' },
  { text: 'bloomed roses & new beginnings.', qStyle: 'q-torn' },
  { text: 'MY DREAM FUTURE', qStyle: 'q-tape' },
  { text: '100% DONE', qStyle: 'q-stamp' },
  { text: 'Focus on improving yourself, not proving yourself.', qStyle: 'q-torn' },
];

export const VISION_STICKERS = ['🌸', '🌼', '✨', '🦋', '🌿', '🤍', '🎯', '✈️'];

export const VISION_RATIO_META: Record<
  VisionBoardRatio,
  { label: string; exportW: number; exportH: number; desc: string }
> = {
  '916': { label: '9:16', exportW: 1080, exportH: 1920, desc: 'Phone Wallpaper (1080×1920 px)' },
  '45': { label: '4:5', exportW: 1080, exportH: 1350, desc: 'Social Post (1080×1350 px)' },
  a4: { label: 'A4 Print', exportW: 1240, exportH: 1754, desc: 'A4 Poster (210×297 mm)' },
  '169': { label: '16:9', exportW: 1920, exportH: 1080, desc: 'Desktop Banner (1920×1080 px)' },
};

const SCRAPBOOK_SLOTS: Array<{ x: number; y: number; w: number; h: number; r: number }> = [
  { x: -1, y: -1, w: 49, h: 27, r: -1.4 },
  { x: 43, y: -2, w: 59, h: 28, r: 1.2 },
  { x: -2, y: 24, w: 44, h: 31, r: -1.0 },
  { x: 38, y: 24, w: 35, h: 28, r: 0.9 },
  { x: 68, y: 23, w: 34, h: 31, r: -1.3 },
  { x: -2, y: 52, w: 40, h: 28, r: 1.4 },
  { x: 34, y: 50, w: 36, h: 27, r: -0.9 },
  { x: 66, y: 51, w: 36, h: 30, r: 1.3 },
  { x: -2, y: 76, w: 54, h: 26, r: -0.7 },
  { x: 48, y: 76, w: 54, h: 26, r: 1.1 },
];

const EDITORIAL_SLOTS: Array<{ x: number; y: number; w: number; h: number }> = [
  { x: 1, y: 1, w: 32, h: 31 },
  { x: 67, y: 1, w: 32, h: 31 },
  { x: 34, y: 27, w: 32, h: 24 },
  { x: 1, y: 33, w: 32, h: 34 },
  { x: 67, y: 54, w: 32, h: 23 },
  { x: 34, y: 63, w: 32, h: 20 },
  { x: 1, y: 78, w: 32, h: 21 },
  { x: 67, y: 78, w: 32, h: 21 },
];

export function makeVisionId(prefix = 'vis'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/** Auto-place legacy or unpositioned items neatly into Scrapbook or Editorial presets */
export function ensureVisionPlacement(
  items: VisionBoardItem[],
  preset: VisionBoardPreset
): VisionBoardItem[] {
  let photoIdx = 0;
  return items.map((item, idx) => {
    if (
      typeof item.x === 'number' &&
      typeof item.y === 'number' &&
      typeof item.w === 'number' &&
      typeof item.h === 'number'
    ) {
      return item;
    }
    const isPhoto = (item.kind ?? 'photo') === 'photo';
    if (isPhoto) {
      const i = photoIdx++;
      if (preset === 'editorial') {
        const slot = EDITORIAL_SLOTS[i % EDITORIAL_SLOTS.length];
        return {
          ...item,
          kind: 'photo',
          x: slot.x,
          y: slot.y,
          w: slot.w,
          h: slot.h,
          rotation: 0,
          zIndex: 2 + i,
          frame: item.frame ?? 'none',
          filter: item.filter ?? 'soft',
          radius: item.radius ?? 0,
        };
      }
      const slot = SCRAPBOOK_SLOTS[i % SCRAPBOOK_SLOTS.length];
      return {
        ...item,
        kind: 'photo',
        x: slot.x + Math.floor(i / SCRAPBOOK_SLOTS.length) * 3,
        y: slot.y + Math.floor(i / SCRAPBOOK_SLOTS.length) * 3,
        w: slot.w,
        h: slot.h,
        rotation: slot.r,
        zIndex: 2 + i,
        frame: item.frame ?? 'cream',
        filter: item.filter ?? 'warm',
        radius: item.radius ?? 3,
      };
    }
    return {
      ...item,
      x: 18 + ((idx * 11) % 36),
      y: 22 + ((idx * 13) % 50),
      w: item.kind === 'sticker' ? 16 : 40,
      h: item.kind === 'sticker' ? 10 : 8,
      rotation: item.rotation ?? -1.5,
      zIndex: item.zIndex ?? 20 + idx,
    };
  });
}

/** Re-apply Scrapbook or Cream Editorial layout positions to visible items */
export function applyVisionPreset(
  items: VisionBoardItem[],
  preset: VisionBoardPreset
): VisionBoardItem[] {
  if (preset === 'freeform') {
    return items.map((it) => ({ ...it, hiddenFromBoard: true }));
  }
  const photos = items.filter((i) => (i.kind ?? 'photo') === 'photo');
  const others = items.filter((i) => (i.kind ?? 'photo') !== 'photo');

  const laidPhotos = photos.map((p, i) => {
    if (preset === 'editorial') {
      const slot = EDITORIAL_SLOTS[i % EDITORIAL_SLOTS.length];
      return {
        ...p,
        hiddenFromBoard: false,
        x: slot.x,
        y: slot.y,
        w: slot.w,
        h: slot.h,
        rotation: 0,
        zIndex: 2 + i,
        frame: 'none' as const,
        filter: 'soft' as const,
        radius: 0,
      };
    }
    const slot = SCRAPBOOK_SLOTS[i % SCRAPBOOK_SLOTS.length];
    return {
      ...p,
      hiddenFromBoard: false,
      x: slot.x,
      y: slot.y,
      w: slot.w,
      h: slot.h,
      rotation: slot.r,
      zIndex: 2 + i,
      frame: 'cream' as const,
      filter: 'warm' as const,
      radius: 3,
    };
  });

  const laidOthers = others.map((o, i) => ({
    ...o,
    hiddenFromBoard: false,
    rotation: preset === 'editorial' ? 0 : o.rotation ?? ((i % 2 === 0 ? -1 : 1) * 1.6),
    zIndex: 22 + i,
  }));

  return [...laidPhotos, ...laidOthers];
}

export function buildVisionShareCaption(config: VisionBoardConfig, photoCount: number): string {
  return `My ${config.stampText || '2027'} Vision Board ✨ (${photoCount} pinned dream${photoCount === 1 ? '' : 's'}) — created with Orbit Hub`;
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

/** Composite the exact Vision Board poster to a crisp PNG Data URL (zero UI chrome) */
export async function exportVisionBoardToPng(
  items: VisionBoardItem[],
  config: VisionBoardConfig
): Promise<string> {
  const meta = VISION_RATIO_META[config.ratio];
  const cw = meta.exportW;
  const ch = meta.exportH;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  ctx.fillStyle = config.bgColor || '#F4EFE7';
  ctx.fillRect(0, 0, cw, ch);

  const visible = ensureVisionPlacement(items, config.preset)
    .filter((i) => !i.hiddenFromBoard)
    .sort((a, b) => (a.zIndex ?? 1) - (b.zIndex ?? 1));

  for (const item of visible) {
    const x = ((item.x ?? 10) / 100) * cw;
    const y = ((item.y ?? 10) / 100) * ch;
    const w = ((item.w ?? 36) / 100) * cw;
    const h = ((item.h ?? 24) / 100) * ch;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(((item.rotation ?? 0) * Math.PI) / 180);

    const kind = item.kind ?? 'photo';
    if (kind === 'photo') {
      const img = await loadImg(item.imageDataUrl);
      const isPol = item.frame === 'polaroid';
      const pad = isPol ? Math.round(cw * 0.015) : 0;
      const botPad = isPol ? Math.round(cw * 0.052) : 0;

      if (item.frame !== 'none') {
        ctx.shadowColor = 'rgba(0,0,0,0.22)';
        ctx.shadowBlur = Math.round(cw * 0.025);
        ctx.shadowOffsetY = Math.round(cw * 0.008);
      }
      if (isPol) {
        ctx.fillStyle = '#FFFDF8';
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.shadowColor = 'transparent';
      }

      const ix = -w / 2 + pad;
      const iy = -h / 2 + pad;
      const iw = Math.max(10, w - pad * 2);
      const ih = Math.max(10, h - pad - botPad);

      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(ix, iy, iw, ih);
        ctx.clip();
        if (item.filter === 'warm') ctx.filter = 'sepia(0.14) saturate(1.06) contrast(0.98)';
        else if (item.filter === 'soft') ctx.filter = 'saturate(0.82) contrast(0.94) brightness(1.03)';
        else if (item.filter === 'bw') ctx.filter = 'grayscale(1) contrast(1.06)';
        const ir = img.width / img.height;
        const tr = iw / ih;
        let dw = iw;
        let dh = ih;
        if (ir > tr) {
          dh = ih;
          dw = ih * ir;
        } else {
          dw = iw;
          dh = iw / ir;
        }
        ctx.drawImage(img, ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh);
        ctx.restore();
      }

      if (item.frame === 'cream') {
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = 'rgba(255,252,246,0.94)';
        ctx.lineWidth = Math.max(4, Math.round(cw * 0.007));
        ctx.strokeRect(-w / 2, -h / 2, w, h);
      } else if (isPol && item.caption) {
        ctx.fillStyle = '#362E28';
        ctx.font = `700 ${Math.round(cw * 0.022)}px -apple-system, BlinkMacSystemFont, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.caption.slice(0, 32), 0, h / 2 - botPad / 2, iw);
      }
    } else if (kind === 'quote') {
      const style = item.qStyle ?? 'q-torn';
      ctx.shadowColor = 'rgba(0,0,0,0.16)';
      ctx.shadowBlur = Math.round(cw * 0.018);
      ctx.fillStyle =
        style === 'q-tape'
          ? '#8B7B68'
          : style === 'q-serif'
          ? '#F5EFE6'
          : style === 'q-1111'
          ? '#FAF7F2'
          : style === 'q-stamp'
          ? '#FFFFFF'
          : '#FCF9F2';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.shadowColor = 'transparent';
      if (style === 'q-stamp') {
        ctx.strokeStyle = '#1F4A3C';
        ctx.lineWidth = Math.max(3, Math.round(cw * 0.004));
        ctx.strokeRect(-w / 2, -h / 2, w, h);
      }
      ctx.fillStyle =
        style === 'q-tape' ? '#FAF6F0' : style === 'q-stamp' ? '#1F4A3C' : '#26211C';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (style === 'q-1111') {
        ctx.font = `500 ${Math.round(cw * 0.065)}px Georgia, serif`;
        ctx.fillText(item.caption, 0, -h * 0.1, w * 0.9);
        if (item.subText) {
          ctx.font = `400 ${Math.round(cw * 0.021)}px Georgia, serif`;
          ctx.fillText(item.subText.slice(0, 48), 0, h * 0.24, w * 0.88);
        }
      } else {
        const fSize = Math.round(cw * (style === 'q-serif' ? 0.032 : 0.026));
        ctx.font =
          style === 'q-label'
            ? `800 ${fSize}px Georgia, serif`
            : style === 'q-stamp'
            ? `800 ${fSize}px monospace`
            : `${style === 'q-serif' ? 'italic ' : ''}600 ${fSize}px Georgia, serif`;
        const label = style === 'q-label' ? item.caption.toUpperCase() : item.caption;
        const lines = wrapCanvasText(ctx, label, w * 0.86);
        const lh = fSize * 1.25;
        lines.forEach((ln, li) => {
          ctx.fillText(ln, 0, (li - (lines.length - 1) / 2) * lh, w * 0.9);
        });
      }
    } else if (kind === 'sticker') {
      ctx.font = `${Math.round(Math.min(w, h) * 0.82)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.caption, 0, 0);
    }

    ctx.restore();
  }

  if (config.stampMode !== 'off' && config.stampText.trim()) {
    const sy = (config.stampY / 100) * ch;
    const fSize = Math.round((config.stampSize / 392) * cw);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (config.stampMode === 'editorial') {
      ctx.font = `700 ${Math.round(fSize * 0.72)}px Georgia, serif`;
      const tw = ctx.measureText(config.stampText).width + cw * 0.08;
      const th = fSize * 0.98;
      ctx.fillStyle = 'rgba(250, 246, 239, 0.9)';
      ctx.fillRect(cw / 2 - tw / 2, sy - th / 2, tw, th);
      ctx.fillStyle = '#1F1B18';
      ctx.fillText(config.stampText, cw / 2, sy);
    } else if (config.stampMode === 'glass') {
      ctx.font = `900 ${Math.round(fSize * 0.8)}px -apple-system, sans-serif`;
      const tw = ctx.measureText(config.stampText).width + cw * 0.09;
      const th = fSize * 1.04;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.fillRect(cw / 2 - tw / 2, sy - th / 2, tw, th);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(config.stampText, cw / 2, sy);
    } else {
      ctx.font = `900 ${fSize}px -apple-system, sans-serif`;
      ctx.shadowColor = 'rgba(0,0,0,0.44)';
      ctx.shadowBlur = Math.round(cw * 0.035);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(config.stampText, cw / 2, sy);
    }
    ctx.restore();
  }

  return canvas.toDataURL('image/png');
}
