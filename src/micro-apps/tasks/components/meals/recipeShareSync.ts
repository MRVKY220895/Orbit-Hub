import { doc, setDoc } from 'firebase/firestore';
import { getFirebaseInstances, isFirebaseConfigured } from '../../../../core/firebaseConfig';
import { generateShortShopId } from '../../../../core/sharedShopSync';
import { logDiagnostic } from '../../../../core/diagnostics';
import type { RecipeItem } from '../../types';
import { fmtScaledQty, parseStepItems, totalMins } from './mealMeta';

export interface SharedRecipePayload {
  ownerUid: string;
  name: string;
  mealType: string;
  diet: RecipeItem['diet'];
  cuisine: string;
  prepMins: number;
  cookMins: number;
  servings: number;
  rating: number;
  ingredients: Array<{
    n: string;
    q: string;
    qv?: number;
    qu?: string;
    sc?: boolean;
  }>;
  stepItems: Array<{ text: string; timerMins?: number }>;
  myTweaks: string;
  creatorHandle: string;
  sharedByHandle: string;
  sourceUrl: string;
  sourcePlatform: string;
  cookCount: number;
  imageUrl: string;
  updatedAt: string;
}

function getWebOrigin(): string {
  if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    return window.location.origin;
  }
  return 'https://orbit-hub-66a1c.web.app';
}

export function buildShortRecipeUrl(shortId: string): string {
  return `${getWebOrigin()}/recipe.html#s=${shortId}`;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function encodeOfflineHash(payload: Omit<SharedRecipePayload, 'ownerUid'>): Promise<string> {
  const json = JSON.stringify(payload);
  const raw = new TextEncoder().encode(json);
  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    writer.write(raw);
    writer.close();
    const out = new Uint8Array(await new Response(cs.readable).arrayBuffer());
    return `${getWebOrigin()}/recipe.html#z=${bytesToBase64Url(out)}`;
  }
  return `${getWebOrigin()}/recipe.html#j=${bytesToBase64Url(raw)}`;
}

export async function publishSharedRecipe(
  recipe: RecipeItem,
  sharedByHandle = ''
): Promise<{ shortId?: string; url: string; mode: 'cloud' | 'offline'; error?: string }> {
  // Intentionally omit private cookLogs[] photos to stay compact & respect Spark limits
  const safeImage =
    recipe.imageUrl && recipe.imageUrl.length <= 200_000 && /^https?:\/\//i.test(recipe.imageUrl)
      ? recipe.imageUrl
      : '';
  const base: Omit<SharedRecipePayload, 'ownerUid'> = {
    name: recipe.name.slice(0, 120),
    mealType: recipe.mealType,
    diet: recipe.diet,
    cuisine: (recipe.cuisine || '').slice(0, 60),
    prepMins: Math.max(0, Number(recipe.prepMins) || 0),
    cookMins: Math.max(0, Number(recipe.cookMins) || 0),
    servings: Math.max(1, Number(recipe.servings) || 1),
    rating: Math.max(0, Math.min(5, Number(recipe.rating) || 0)),
    ingredients: recipe.ingredients.slice(0, 80).map((i) => {
      const out: SharedRecipePayload['ingredients'][number] = {
        n: i.name.slice(0, 100),
        q: i.qty.slice(0, 40),
        sc: i.scalable !== false,
      };
      if (i.qtyValue !== undefined && Number.isFinite(i.qtyValue)) out.qv = i.qtyValue;
      if (i.qtyUnit) out.qu = i.qtyUnit;
      return out;
    }),
    stepItems: parseStepItems(recipe)
      .slice(0, 60)
      .map((s) => ({
        text: s.text.slice(0, 600),
        ...(s.timerMins ? { timerMins: s.timerMins } : {}),
      })),
    myTweaks: (recipe.myTweaks || '').slice(0, 400),
    creatorHandle: (recipe.creatorHandle || '').slice(0, 50),
    sharedByHandle: sharedByHandle.slice(0, 50),
    sourceUrl: recipe.link && /^https?:\/\//i.test(recipe.link) ? recipe.link.slice(0, 400) : '',
    sourcePlatform: recipe.sourcePlatform || 'manual',
    cookCount: Math.max(0, Number(recipe.cookCount) || 0),
    imageUrl: safeImage,
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured()) {
    try {
      const { auth, db } = getFirebaseInstances();
      if (typeof auth.authStateReady === 'function') await auth.authStateReady();
      const user = auth.currentUser;
      if (user && user.emailVerified) {
        const shortId =
          recipe.activeShareRecipeId && /^[a-zA-Z0-9_-]{8,16}$/.test(recipe.activeShareRecipeId)
            ? recipe.activeShareRecipeId
            : generateShortShopId(8);
        await setDoc(doc(db, 'sharedRecipes', shortId), {
          ownerUid: user.uid,
          ...base,
        } satisfies SharedRecipePayload);
        return { shortId, url: buildShortRecipeUrl(shortId), mode: 'cloud' };
      }
    } catch (err) {
      logDiagnostic('recipeShareSync.publish', err);
      const url = await encodeOfflineHash(base);
      return {
        url,
        mode: 'offline',
        error: err instanceof Error ? err.message : 'Cloud share unavailable; created offline link.',
      };
    }
  }

  return { url: await encodeOfflineHash(base), mode: 'offline' };
}

export function buildIgCaption(recipe: RecipeItem, handle: string, shareUrl?: string): string {
  const tags = [
    '#homecooking',
    '#mealprep',
    '#orbithub',
    recipe.cuisine ? `#${recipe.cuisine.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}` : '',
    recipe.diet === 'veg' || recipe.diet === 'vegan' ? '#vegrecipes' : '#highprotein',
  ]
    .filter(Boolean)
    .join(' ');
  const parts = [
    `Cooked ${recipe.name} (${totalMins(recipe)} min · serves ${recipe.servings})`,
    recipe.creatorHandle ? `Inspired by ${recipe.creatorHandle}` : '',
    recipe.myTweaks ? `My tweak: ${recipe.myTweaks}` : '',
    shareUrl
      ? `Full interactive recipe & scaler:\n${shareUrl}`
      : 'Cook & track recipes free on Orbit Hub: https://orbit-hub-66a1c.web.app/?app=tasks&ref=recipes',
    handle ? `Saved via Orbit Hub · ${handle}` : '',
    tags,
  ].filter(Boolean);
  return parts.join('\n\n');
}

export function buildWhatsAppRecipeText(recipe: RecipeItem, shareUrl?: string): string {
  const ings = recipe.ingredients.map((i) => `• ${i.name}${i.qty ? ` — ${fmtScaledQty(i, 1)}` : ''}`);
  const steps = parseStepItems(recipe).map((s, idx) => `${idx + 1}. ${s.text}`);
  return [
    `*${recipe.name}* (${recipe.diet.toUpperCase()} · ${totalMins(recipe)}m · ${recipe.servings} servings)`,
    recipe.creatorHandle ? `Credit: ${recipe.creatorHandle}` : '',
    '',
    '*Ingredients:*',
    ...ings,
    '',
    '*Instructions:*',
    ...steps,
    recipe.myTweaks ? `\n*My Tweak:* ${recipe.myTweaks}` : '',
    shareUrl
      ? `\nOpen interactive recipe: ${shareUrl}`
      : '\nSaved on Orbit Hub: https://orbit-hub-66a1c.web.app/?app=tasks&ref=recipes',
  ]
    .filter((l) => l !== undefined)
    .join('\n');
}
