import type { RecipeItem } from '../../types';
import { fmtScaledQty, parseStepItems, totalMins } from './mealMeta';

export type ShareCardTheme = 'app' | 'warm' | 'dark' | 'terra';
export type ShareCardFormat = 'story' | 'carousel';

export interface SharePalette {
  label: string;
  bg: string;
  fg: string;
  sub: string;
  chip: string;
  accent: string;
  border: string;
}

export const SHARE_THEMES: Record<ShareCardTheme, SharePalette> = {
  app: {
    label: 'App Theme',
    bg: '#12151E',
    fg: '#F8FAFC',
    sub: '#94A3B8',
    chip: '#1B202E',
    accent: '#10B981',
    border: '#2B3245',
  },
  warm: {
    label: 'Warm Paper',
    bg: '#FAF4EB',
    fg: '#1F1A14',
    sub: '#6B5E50',
    chip: '#EFE4D3',
    accent: '#B45309',
    border: '#E5D7C2',
  },
  dark: {
    label: 'Editorial',
    bg: '#10141D',
    fg: '#F8FAFC',
    sub: '#94A3B8',
    chip: '#1B2232',
    accent: '#10B981',
    border: '#273248',
  },
  terra: {
    label: 'Terracotta',
    bg: '#2C1814',
    fg: '#FFF4EB',
    sub: '#E2B8A6',
    chip: '#47251E',
    accent: '#F59E0B',
    border: '#613329',
  },
};

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      out.push(line);
      line = w;
      if (out.length >= maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && out.length < maxLines) out.push(line);
  return out;
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function renderRecipeShareCardBlob(
  recipe: RecipeItem,
  opts: {
    format: ShareCardFormat;
    slide: 1 | 2 | 3 | 4;
    theme: ShareCardTheme;
    handle: string;
    isLightApp?: boolean;
  }
): Promise<Blob> {
  const w = 1080;
  const h = opts.format === 'story' ? 1920 : 1350;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const pal: SharePalette =
    opts.theme === 'app' && opts.isLightApp
      ? {
          label: 'App Theme',
          bg: '#FFFFFF',
          fg: '#0F172A',
          sub: '#475569',
          chip: '#F1F5F9',
          accent: '#059669',
          border: '#CBD5E1',
        }
      : SHARE_THEMES[opts.theme];

  // Background
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle inner frame
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(48, 48, w - 96, h - 96, 48);
  ctx.stroke();

  const padX = 96;
  const contentW = w - padX * 2;

  // Top Header
  ctx.fillStyle = pal.sub;
  ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    opts.format === 'story' ? 'RECIPE CARD' : `SLIDE ${opts.slide} / 4`,
    padX,
    130
  );
  const brand = 'ORBIT HUB';
  ctx.fillText(brand, w - padX - ctx.measureText(brand).width, 130);

  let y = 260;

  if (opts.format === 'carousel' && opts.slide === 2) {
    ctx.fillStyle = pal.accent;
    ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`02 / INGREDIENTS · ${recipe.servings} SERVINGS`, padX, y);
    y += 70;
    ctx.font = '600 34px "Segoe UI", system-ui, sans-serif';
    for (const ing of recipe.ingredients.slice(0, 12)) {
      ctx.fillStyle = pal.fg;
      ctx.fillText(ing.name.slice(0, 34), padX, y);
      const q = fmtScaledQty(ing, 1);
      ctx.fillStyle = pal.sub;
      ctx.fillText(q, w - padX - ctx.measureText(q).width, y);
      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padX, y + 20);
      ctx.lineTo(w - padX, y + 20);
      ctx.stroke();
      y += 76;
    }
  } else if (opts.format === 'carousel' && opts.slide === 3) {
    ctx.fillStyle = pal.accent;
    ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('03 / COOKING METHOD', padX, y);
    y += 72;
    const steps = parseStepItems(recipe).slice(0, 6);
    ctx.font = '500 32px "Segoe UI", system-ui, sans-serif';
    steps.forEach((s, idx) => {
      ctx.fillStyle = pal.accent;
      ctx.fillText(`${idx + 1}.`, padX, y);
      ctx.fillStyle = pal.fg;
      const lines = wrapLines(ctx, s.text, contentW - 56, 3);
      lines.forEach((ln) => {
        ctx.fillText(ln, padX + 52, y);
        y += 44;
      });
      y += 32;
    });
  } else if (opts.format === 'carousel' && opts.slide === 4) {
    ctx.fillStyle = pal.accent;
    ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('04 / VERDICT & TWEAKS', padX, y);
    y += 120;
    const stars = '★'.repeat(Math.round(recipe.rating || 5)) + '☆'.repeat(Math.max(0, 5 - Math.round(recipe.rating || 5)));
    ctx.font = '700 68px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${stars} ${recipe.rating || '5.0'}`, padX, y);
    y += 100;
    ctx.fillStyle = pal.fg;
    ctx.font = 'italic 42px "Segoe UI", system-ui, sans-serif';
    const quote = recipe.myTweaks || `Cooked ${recipe.cookCount || 1}× in Orbit Hub Kitchen.`;
    for (const ln of wrapLines(ctx, `"${quote}"`, contentW, 5)) {
      ctx.fillText(ln, padX, y);
      y += 58;
    }
    y += 50;
    ctx.fillStyle = pal.chip;
    ctx.beginPath();
    ctx.roundRect(padX, y, contentW, 130, 28);
    ctx.fill();
    ctx.fillStyle = pal.sub;
    ctx.font = '600 30px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      `Cooked ${recipe.cookCount || 0}× · Interactive scaler at orbit-hub-66a1c.web.app/recipe.html`,
      padX + 36,
      y + 76
    );
  } else {
    // Cover / Story
    const img = await loadCorsImage(recipe.imageUrl || '');
    if (img) {
      const imgH = opts.format === 'story' ? 560 : 380;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(padX, y - 40, contentW, imgH, 32);
      ctx.clip();
      const ratio = Math.max(contentW / img.width, imgH / img.height);
      const dw = img.width * ratio;
      const dh = img.height * ratio;
      ctx.drawImage(img, padX + (contentW - dw) / 2, y - 40 + (imgH - dh) / 2, dw, dh);
      ctx.restore();
      y += imgH + 40;
    } else {
      y += 120;
    }

    // Diet Pill
    const dietColor =
      recipe.diet === 'veg' ? '#16A34A' : recipe.diet === 'vegan' ? '#059669' : recipe.diet === 'egg' ? '#D97706' : '#DC2626';
    ctx.fillStyle = pal.chip;
    ctx.beginPath();
    ctx.roundRect(padX, y, 360, 62, 31);
    ctx.fill();
    ctx.fillStyle = dietColor;
    ctx.beginPath();
    ctx.arc(padX + 38, y + 31, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.fg;
    ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${recipe.diet.toUpperCase()} · ${recipe.mealType}`, padX + 66, y + 41);
    y += 130;

    // Title
    ctx.fillStyle = pal.fg;
    ctx.font = '800 84px "Segoe UI", system-ui, sans-serif';
    for (const ln of wrapLines(ctx, recipe.name, contentW, 3)) {
      ctx.fillText(ln, padX, y);
      y += 96;
    }
    y += 18;

    // Meta line
    ctx.fillStyle = pal.sub;
    ctx.font = '600 32px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      `Prep ${recipe.prepMins}m · Cook ${recipe.cookMins || 0}m · Total ${totalMins(recipe)}m · ${recipe.servings} servings`,
      padX,
      y
    );
    y += 80;

    // Summary Box
    ctx.fillStyle = pal.chip;
    ctx.beginPath();
    ctx.roundRect(padX, y, contentW, opts.format === 'story' ? 320 : 180, 28);
    ctx.fill();
    ctx.fillStyle = pal.accent;
    ctx.font = '800 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      opts.format === 'story' ? 'KEY INGREDIENTS' : 'SWIPE FOR FULL RECIPE →',
      padX + 36,
      y + 58
    );
    ctx.fillStyle = pal.fg;
    ctx.font = '500 32px "Segoe UI", system-ui, sans-serif';
    const boxText =
      opts.format === 'story'
        ? recipe.ingredients.slice(0, 8).map((i) => i.name).join(' · ')
        : 'Ingredients, step-by-step instructions & kitchen tweaks';
    let by = y + 116;
    for (const ln of wrapLines(ctx, boxText, contentW - 72, opts.format === 'story' ? 4 : 2)) {
      ctx.fillText(ln, padX + 36, by);
      by += 44;
    }
  }

  // Footer
  const footerY = h - 120;
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, footerY - 52);
  ctx.lineTo(w - padX, footerY - 52);
  ctx.stroke();

  ctx.fillStyle = pal.sub;
  ctx.font = '600 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    recipe.creatorHandle ? `Inspired by ${recipe.creatorHandle}` : 'Orbit Hub Kitchen',
    padX,
    footerY
  );
  if (opts.handle.trim()) {
    ctx.fillStyle = pal.accent;
    ctx.font = '700 32px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(opts.handle.trim(), w - padX - ctx.measureText(opts.handle.trim()).width, footerY);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG'));
    }, 'image/png');
  });
}
