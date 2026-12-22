import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileDown,
  Link2,
  Loader2,
  MessageCircle,
} from 'lucide-react';
import type { RecipeItem } from '../../types';
import { DietMark, fmtScaledQty, MealLogo, parseStepItems, totalMins } from './mealMeta';
import {
  renderRecipeShareCardBlob,
  SHARE_THEMES,
  type ShareCardFormat,
  type ShareCardTheme,
} from './recipeShareCanvas';
import {
  buildIgCaption,
  buildWhatsAppRecipeText,
  publishSharedRecipe,
} from './recipeShareSync';

interface RecipeShareStudioProps {
  recipes: RecipeItem[];
  activeRecipe: RecipeItem | null;
  creatorProfileHandle: string;
  isMobile: boolean;
  onSelectRecipe: (recipe: RecipeItem) => void;
  onSaveCreatorHandle: (handle: string) => void;
  onUpdateRecipeShareId: (recipeId: string, shortId: string) => void;
  onExportPdf: (recipe: RecipeItem) => void;
  onNotify: (msg: string) => void;
}

export const RecipeShareStudio: React.FC<RecipeShareStudioProps> = ({
  recipes,
  activeRecipe,
  creatorProfileHandle,
  isMobile,
  onSelectRecipe,
  onSaveCreatorHandle,
  onUpdateRecipeShareId,
  onExportPdf,
  onNotify,
}) => {
  const activeList = useMemo(() => recipes.filter((r) => !r.deletedAt), [recipes]);
  const recipe = activeRecipe || activeList[0] || null;
  const [format, setFormat] = useState<ShareCardFormat>('story');
  const [slide, setSlide] = useState<1 | 2 | 3 | 4>(1);
  const [theme, setTheme] = useState<ShareCardTheme>('terra');
  const [handle, setHandle] = useState(creatorProfileHandle);
  const [shareUrl, setShareUrl] = useState('');
  const [busy, setBusy] = useState(false);

  if (!recipe) {
    return (
      <div className="p-8 rounded-2xl bg-orbit-card border border-dashed border-white/10 text-center text-xs text-slate-400">
        Save a recipe first to create Instagram Story cards, carousels, or live share links.
      </div>
    );
  }

  const pal = SHARE_THEMES[theme];
  const isLight = typeof document !== 'undefined' && document.documentElement.classList.contains('light');
  const previewPal =
    theme === 'app' && isLight
      ? {
          bg: '#FFFFFF',
          fg: '#0F172A',
          sub: '#475569',
          chip: '#F1F5F9',
          accent: '#059669',
          border: '#CBD5E1',
        }
      : pal;

  const handlePublishLink = async () => {
    setBusy(true);
    try {
      const res = await publishSharedRecipe(recipe, handle.trim());
      setShareUrl(res.url);
      if (res.shortId) onUpdateRecipeShareId(recipe.id, res.shortId);
      await navigator.clipboard?.writeText(res.url).catch(() => {});
      onNotify(
        res.mode === 'cloud'
          ? 'Live read-only link created & copied!'
          : 'Offline recipe link created & copied!'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPng = async () => {
    setBusy(true);
    try {
      const blob = await renderRecipeShareCardBlob(recipe, {
        format,
        slide,
        theme,
        handle,
        isLightApp: isLight,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const slug = recipe.name.replace(/[^a-zA-Z0-9]+/g, '_');
      a.download = format === 'story' ? `${slug}_Story.png` : `${slug}_Slide${slide}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify('Downloaded crisp 1080px PNG card!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'PNG export failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCaption = async () => {
    const caption = buildIgCaption(recipe, handle.trim(), shareUrl || undefined);
    await navigator.clipboard?.writeText(caption).catch(() => {});
    onNotify('Instagram caption copied!');
  };

  const handleCopyWhatsApp = async () => {
    const text = buildWhatsAppRecipeText(recipe, shareUrl || undefined);
    await navigator.clipboard?.writeText(text).catch(() => {});
    onNotify('WhatsApp recipe text copied!');
  };

  const steps = parseStepItems(recipe);

  const previewCard = (
    <div className="flex flex-col items-center gap-2.5">
      <div
        className={`w-full ${isMobile ? 'max-w-[270px]' : 'max-w-[320px]'} rounded-3xl overflow-hidden shadow-xl ${
          format === 'story' ? 'aspect-[9/16]' : 'aspect-[4/5]'
        }`}
        style={{
          backgroundColor: previewPal.bg,
          color: previewPal.fg,
          border: `1px solid ${previewPal.border}`,
        }}
      >
        <div className="h-full p-5 flex flex-col justify-between">
          <div
            className="flex justify-between text-[11px] font-bold"
            style={{ color: previewPal.sub }}
          >
            <span>{format === 'story' ? 'RECIPE CARD' : `SLIDE ${slide} / 4`}</span>
            <span>ORBIT HUB</span>
          </div>

          <div className="my-auto py-3">
            {format === 'carousel' && slide === 2 ? (
              <div className="space-y-2 text-xs">
                <div className="uppercase tracking-widest font-bold" style={{ color: previewPal.accent }}>
                  02 / Ingredients · {recipe.servings}s
                </div>
                <div className="space-y-1.5">
                  {recipe.ingredients.slice(0, 8).map((i, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between gap-2 pb-1"
                      style={{ borderBottom: `1px solid ${previewPal.border}` }}
                    >
                      <span className="truncate">{i.name}</span>
                      <strong className="font-mono-num shrink-0">{fmtScaledQty(i, 1)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            ) : format === 'carousel' && slide === 3 ? (
              <div className="space-y-2 text-xs">
                <div className="uppercase tracking-widest font-bold" style={{ color: previewPal.accent }}>
                  03 / Method
                </div>
                <ol className="space-y-2 leading-snug">
                  {steps.slice(0, 5).map((s, idx) => (
                    <li key={idx} className="line-clamp-3">
                      <strong style={{ color: previewPal.accent }}>{idx + 1}.</strong> {s.text}
                    </li>
                  ))}
                </ol>
              </div>
            ) : format === 'carousel' && slide === 4 ? (
              <div className="space-y-3 text-xs">
                <div className="uppercase tracking-widest font-bold" style={{ color: previewPal.accent }}>
                  04 / Verdict
                </div>
                <div className="text-2xl font-bold" style={{ color: previewPal.accent }}>
                  {'★'.repeat(Math.round(recipe.rating || 5))} {recipe.rating || '5.0'}
                </div>
                <p className="italic leading-relaxed">
                  &ldquo;{recipe.myTweaks || `Cooked ${recipe.cookCount || 1}× in Orbit Hub Kitchen.`}&rdquo;
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recipe.imageUrl && (
                  <img
                    src={recipe.imageUrl}
                    alt={recipe.name}
                    className={`w-full ${format === 'story' ? 'h-32' : 'h-24'} object-cover rounded-2xl`}
                  />
                )}
                <div
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold"
                  style={{ backgroundColor: previewPal.chip, color: previewPal.fg }}
                >
                  <DietMark diet={recipe.diet} />
                  <MealLogo meal={recipe.mealType} className="w-3 h-3" />
                  <span>{recipe.cuisine || recipe.mealType}</span>
                </div>
                <h4 className="text-xl font-extrabold leading-tight">{recipe.name}</h4>
                <div className="text-[11px] font-mono-num" style={{ color: previewPal.sub }}>
                  Prep {recipe.prepMins}m · Cook {recipe.cookMins || 0}m · {recipe.servings}s
                </div>
                <div
                  className="p-2.5 rounded-2xl text-[11px]"
                  style={{ backgroundColor: previewPal.chip }}
                >
                  {format === 'story'
                    ? recipe.ingredients.slice(0, 6).map((i) => i.name).join(' · ')
                    : 'Swipe for Ingredients, Method & Tweaks →'}
                </div>
              </div>
            )}
          </div>

          <div
            className="pt-2.5 flex justify-between gap-2 text-[11px]"
            style={{ borderTop: `1px solid ${previewPal.border}`, color: previewPal.sub }}
          >
            <span className="truncate">
              Credit: <strong style={{ color: previewPal.fg }}>{recipe.creatorHandle || 'Orbit Kitchen'}</strong>
            </span>
            <span className="font-bold shrink-0" style={{ color: previewPal.accent }}>
              {handle.trim()}
            </span>
          </div>
        </div>
      </div>

      {format === 'carousel' && (
        <div className="flex items-center gap-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setSlide((s) => (s === 1 ? 4 : ((s - 1) as 1 | 2 | 3 | 4)))}
            className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-slate-200 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono-num text-slate-400">Slide {slide} / 4</span>
          <button
            type="button"
            onClick={() => setSlide((s) => (s === 4 ? 1 : ((s + 1) as 1 | 2 | 3 | 4)))}
            className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-slate-200 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );

  const controls = (
    <div className="p-4 rounded-2xl bg-orbit-card border border-white/8 space-y-3 text-xs">
      <div className="font-bold text-sm text-white">Instagram &amp; Social Share</div>

      <select
        aria-label="Choose recipe to share"
        value={recipe.id}
        onChange={(e) => {
          const next = activeList.find((x) => x.id === e.target.value);
          if (next) {
            onSelectRecipe(next);
            setShareUrl('');
          }
        }}
        className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-white"
      >
        {activeList.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>

      <div className="grid grid-cols-2 gap-1.5 font-semibold">
        <button
          type="button"
          onClick={() => setFormat('story')}
          className={`py-2 rounded-xl border cursor-pointer ${
            format === 'story'
              ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
              : 'bg-orbit-bg border-white/8 text-slate-400'
          }`}
        >
          9:16 Story
        </button>
        <button
          type="button"
          onClick={() => setFormat('carousel')}
          className={`py-2 rounded-xl border cursor-pointer ${
            format === 'carousel'
              ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
              : 'bg-orbit-bg border-white/8 text-slate-400'
          }`}
        >
          4:5 Carousel
        </button>
      </div>

      <div className="space-y-1">
        <span className="text-[11px] font-semibold text-slate-400 block">Card Export Theme</span>
        <div className="grid grid-cols-2 gap-1.5 font-semibold">
          {(Object.keys(SHARE_THEMES) as ShareCardTheme[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTheme(k)}
              className={`py-1.5 rounded-xl border cursor-pointer ${
                theme === k
                  ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/8 bg-orbit-bg text-slate-400'
              }`}
            >
              {SHARE_THEMES[k].label}
            </button>
          ))}
        </div>
      </div>

      <label className="block space-y-1">
        <span className="text-[11px] font-semibold text-slate-400">Your Handle (optional)</span>
        <input
          value={handle}
          onChange={(e) => {
            setHandle(e.target.value);
            onSaveCreatorHandle(e.target.value);
          }}
          placeholder="@yourhandle"
          className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-white"
        />
      </label>

      <button
        type="button"
        disabled={busy}
        onClick={handleDownloadPng}
        className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
      >
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
        Download 1080px PNG
      </button>

      <button
        type="button"
        disabled={busy}
        onClick={handlePublishLink}
        className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/35 text-indigo-200 font-semibold cursor-pointer"
      >
        <Link2 className="w-3.5 h-3.5" /> Create / Copy Live Recipe Link
      </button>

      {shareUrl && (
        <div className="p-2 rounded-xl bg-orbit-bg border border-white/8 font-mono text-[10px] text-emerald-300 break-all">
          {shareUrl}
        </div>
      )}

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={handleCopyCaption}
          className="inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" /> IG Caption
        </button>
        <button
          type="button"
          onClick={handleCopyWhatsApp}
          className="inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold cursor-pointer"
        >
          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
        </button>
      </div>

      <button
        type="button"
        onClick={() => onExportPdf(recipe)}
        className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-orbit-bg hover:bg-white/5 border border-white/10 text-slate-300 font-semibold cursor-pointer"
      >
        <FileDown className="w-3.5 h-3.5" /> Export Recipe as PDF
      </button>
    </div>
  );

  return isMobile ? (
    <div className="space-y-3">
      {previewCard}
      {controls}
    </div>
  ) : (
    <div className="grid grid-cols-12 gap-4 items-start">
      <div className="col-span-4">{controls}</div>
      <div className="col-span-8 p-6 rounded-2xl bg-orbit-card border border-white/8">
        {previewCard}
      </div>
    </div>
  );
};
