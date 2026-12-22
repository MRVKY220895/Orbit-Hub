import type { RecipeItem } from '../../types';
import { fmtScaledQty, parseStepItems, totalMins } from './mealMeta';

export interface CookbookPdfOptions {
  style: 'standard' | 'binder' | 'booklet';
  includeCover: boolean;
  includeToc: boolean;
  includeTweaks: boolean;
  includeCredits: boolean;
  includeLinks: boolean;
  title?: string;
  creatorHandle?: string;
}

function esc(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function dietSymbolHtml(diet: RecipeItem['diet']): string {
  const col =
    diet === 'veg' ? '#16A34A' : diet === 'vegan' ? '#059669' : diet === 'egg' ? '#D97706' : '#DC2626';
  const shape =
    diet === 'non-veg'
      ? `<span style="display:inline-block;width:0;height:0;border-left:4px solid transparent;border-right:4px solid transparent;border-bottom:7px solid ${col}"></span>`
      : `<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${col}"></span>`;
  return `<span style="display:inline-flex;align-items:center;justify-content:center;width:13px;height:13px;border:1.5px solid ${col};border-radius:2px;vertical-align:middle;margin-right:5px">${shape}</span>`;
}

export function buildCookbookHtml(recipes: RecipeItem[], opts: CookbookPdfOptions): string {
  const isCompact = opts.style === 'booklet';
  const isBinder = opts.style === 'binder';
  const title = esc(opts.title || `${opts.creatorHandle ? `${opts.creatorHandle} · ` : ''}Orbit Recipe Cookbook`);
  const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  const coverHtml = opts.includeCover && recipes.length > 1
    ? `<section class="page cover">
        <div class="eyebrow">Orbit Hub · Digital Cookbook</div>
        <h1>${title}</h1>
        <p class="subtitle">${recipes.length} tested recipe${recipes.length === 1 ? '' : 's'} · Exported ${esc(today)}</p>
        <div class="cover-meta">${opts.creatorHandle ? esc(opts.creatorHandle) : 'Personal Kitchen Collection'} · A4 Vector PDF</div>
      </section>`
    : '';

  const tocHtml = opts.includeToc && recipes.length > 1
    ? `<section class="page">
        <h2 class="toc-title">Table of Contents</h2>
        <div class="toc-list">
          ${recipes
            .map(
              (r, idx) => `<div class="toc-row">
                <span>${dietSymbolHtml(r.diet)}<strong>${idx + 1}.</strong> ${esc(r.name)}</span>
                <span class="muted">${esc(r.mealType)} · ${totalMins(r)}m</span>
              </div>`
            )
            .join('')}
        </div>
      </section>`
    : '';

  const recipeHtml = recipes
    .map((r) => {
      const steps = parseStepItems(r);
      return `<article class="${isCompact ? 'recipe-compact' : 'page'} recipe">
        <div class="rec-header">
          <div>
            <h2>${dietSymbolHtml(r.diet)}${esc(r.name)}</h2>
            <div class="meta">
              ${esc(r.mealType)}${r.cuisine ? ` · ${esc(r.cuisine)}` : ''} · Prep ${r.prepMins || 0}m · Cook ${r.cookMins || 0}m · Total ${totalMins(r)}m · Serves ${r.servings || 1}${r.rating ? ` · ★ ${r.rating}` : ''}
            </div>
          </div>
          ${r.cookCount ? `<div class="badge">Cooked ${r.cookCount}×</div>` : ''}
        </div>
        <div class="cols">
          <div class="ing-col">
            <h3>Ingredients (${r.ingredients.length})</h3>
            <ul>
              ${r.ingredients
                .map((i) => `<li><span>${esc(i.name)}</span><strong>${esc(fmtScaledQty(i, 1))}</strong></li>`)
                .join('')}
            </ul>
          </div>
          <div class="step-col">
            <h3>Cooking Instructions</h3>
            <ol>
              ${steps.map((s) => `<li>${esc(s.text)}</li>`).join('')}
            </ol>
          </div>
        </div>
        ${opts.includeTweaks && r.myTweaks ? `<div class="tweak"><strong>My Tweak:</strong> ${esc(r.myTweaks)}</div>` : ''}
        <div class="rec-footer">
          <span>${opts.includeCredits && r.creatorHandle ? `Inspired by ${esc(r.creatorHandle)}` : ''}</span>
          <span>${opts.includeLinks && r.link ? esc(r.link) : 'Orbit Hub'}</span>
        </div>
      </article>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${title}</title>
<style>
  @page { size: A4; margin: ${isBinder ? '18mm 14mm 16mm 22mm' : '14mm'}; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', system-ui, -apple-system, 'Noto Sans Tamil', sans-serif; color: #0F172A; background: #FFFFFF; margin: 0; font-size: ${isCompact ? '10.5px' : '12px'}; line-height: 1.48; }
  .page { page-break-after: always; padding: 6mm 2mm; }
  .page:last-child { page-break-after: auto; }
  .cover { display: flex; flex-direction: column; justify-content: space-between; min-height: 245mm; border: 1px solid #CBD5E1; border-radius: 10px; padding: 24mm 16mm; }
  .eyebrow { text-transform: uppercase; letter-spacing: 0.14em; font-size: 11px; color: #475569; font-weight: 700; }
  h1 { font-size: 34px; margin: 12px 0 8px; line-height: 1.15; }
  .subtitle { font-size: 14px; color: #475569; margin: 0; }
  .cover-meta { font-size: 12px; color: #64748B; border-top: 1px solid #E2E8F0; padding-top: 10px; }
  .toc-title { font-size: 18px; border-bottom: 1.5px solid #0F172A; padding-bottom: 6px; margin-bottom: 14px; }
  .toc-row { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; border-bottom: 1px solid #E2E8F0; }
  .muted { color: #64748B; font-size: 11px; white-space: nowrap; }
  .recipe-compact { border: 1px solid #CBD5E1; border-radius: 8px; padding: 10px 12px; margin-bottom: 10px; break-inside: avoid; }
  .rec-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 1.5px solid #0F172A; padding-bottom: 8px; margin-bottom: 12px; }
  h2 { font-size: ${isCompact ? '14px' : '20px'}; margin: 0; line-height: 1.25; }
  .meta { color: #475569; font-size: 11px; margin-top: 3px; }
  .badge { border: 1px solid #CBD5E1; border-radius: 999px; padding: 2px 9px; font-size: 10px; font-weight: 700; white-space: nowrap; }
  .cols { display: grid; grid-template-columns: 38% 60%; gap: 16px; }
  h3 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #475569; margin: 0 0 6px; }
  ul { list-style: none; padding: 0; margin: 0; }
  ul li { display: flex; justify-content: space-between; gap: 8px; padding: 4px 0; border-bottom: 1px dashed #E2E8F0; }
  ol { margin: 0; padding-left: 18px; }
  ol li { margin-bottom: 6px; }
  .tweak { margin-top: 12px; padding: 8px 10px; border: 1px solid #CBD5E1; border-radius: 6px; background: #F8FAFC; font-style: italic; }
  .rec-footer { display: flex; justify-content: space-between; font-size: 10px; color: #64748B; margin-top: 14px; padding-top: 6px; border-top: 1px solid #E2E8F0; }
</style>
</head>
<body>${coverHtml}${tocHtml}${recipeHtml}</body>
</html>`;
}

export async function exportCookbookPdf(
  recipes: RecipeItem[],
  opts: CookbookPdfOptions
): Promise<'electron' | 'browser'> {
  const html = buildCookbookHtml(recipes, opts);
  const fileName =
    recipes.length === 1
      ? `${recipes[0].name.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`
      : 'Orbit_Recipe_Cookbook.pdf';

  if (typeof window !== 'undefined' && window.orbitDesktop?.exportHtmlToPdf) {
    await window.orbitDesktop.exportHtmlToPdf(html, fileName);
    return 'electron';
  }

  // Web fallback: print via hidden iframe (avoids popup blockers & works across browsers)
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => iframe.remove(), 2000);
    }, 300);
  } else {
    iframe.remove();
  }
  return 'browser';
}
