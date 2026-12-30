import { fetchWithTimeout } from '../../core/http';
import { KEYWORD_CATEGORY_MAP, levenshtein, normalizeText, tokenize } from '../../core/orbis/parser';
import { DEFAULT_GEMINI_MODEL, loadOrbisAiConfig } from '../../core/orbis/geminiEngine';
import { recordGeminiUsage, type GeminiUsageMetaPayload } from '../../core/orbis/geminiUsage';
import type { Transaction, TransactionType } from './types';

export type CategorySuggestionSource = 'history' | 'history_item' | 'keyword' | 'gemini';

export interface CategorySuggestion {
  category: string;
  subCategory?: string;
  confidence: number;
  source: CategorySuggestionSource;
  hits?: number;
  matchedNote?: string;
  reason: string;
}

export interface CategoryPredictionResult {
  best: CategorySuggestion | null;
  alternatives: CategorySuggestion[];
}

export interface PredictCategoryInput {
  text: string;
  itemNames?: string[];
  type: TransactionType;
  transactions: Transaction[];
  categories: string[];
  subCategoriesMap?: Record<string, string[]>;
  now?: number;
}

interface CandidateBucket {
  category: string;
  subCategory?: string;
  score: number;
  hits: number;
  bestTxWeight: number;
  matchedNote?: string;
  hasItemHit: boolean;
  hasExactPhrase: boolean;
  exactRecency: number;
}

const MAX_HISTORY_TXNS = 600;
const FUZZY_SKIP_LEN = 4;

/** Resolve a category name case-insensitively against the user's real category list */
function resolveExistingCategory(raw: string, categories: string[]): string | null {
  const target = raw.trim().toLowerCase();
  if (!target) return null;
  const exact = categories.find((c) => c.trim().toLowerCase() === target);
  if (exact) return exact;
  // Soft partial match (e.g., "Groceries" -> "Grocery", "Bill" -> "Bills")
  const soft = categories.find((c) => {
    const cl = c.trim().toLowerCase();
    return cl.startsWith(target) || target.startsWith(cl);
  });
  return soft || null;
}

/** Resolve best matching user sub-category under a chosen parent category using query tokens */
function resolveExistingSubCategory(
  parentCategory: string,
  hint: string | undefined,
  queryTokens: string[],
  subCategoriesMap: Record<string, string[]>
): string | undefined {
  const subs = subCategoriesMap[parentCategory] || [];
  if (subs.length === 0) return hint;
  if (hint) {
    const hl = hint.toLowerCase();
    const exact = subs.find((s) => s.toLowerCase() === hl);
    if (exact) return exact;
    const partial = subs.find((s) => {
      const sl = s.toLowerCase();
      return sl.includes(hl) || hl.includes(sl);
    });
    if (partial) return partial;
  }
  // Check whether any user sub-category directly contains query tokens (e.g. "petrol" -> "Petrol / Fuel")
  let bestSub: string | undefined;
  let bestScore = 0;
  for (const sub of subs) {
    const subToks = tokenize(sub);
    if (subToks.length === 0) continue;
    let matches = 0;
    for (const qt of queryTokens) {
      if (subToks.some((st) => st === qt || (qt.length >= 3 && st.startsWith(qt)) || (st.length >= 3 && qt.startsWith(st)))) {
        matches += 1;
      }
    }
    if (matches > bestScore) {
      bestScore = matches;
      bestSub = sub;
    }
  }
  return bestSub;
}

function tokenMatchWeight(qt: string, candidateTok: string): number {
  if (qt === candidateTok) return 1.0;
  if (qt.length >= 3 && candidateTok.length >= 3) {
    if (candidateTok.startsWith(qt) || qt.startsWith(candidateTok)) return 0.82;
    if (candidateTok.includes(qt) || qt.includes(candidateTok)) return 0.65;
  }
  if (qt.length >= FUZZY_SKIP_LEN && candidateTok.length >= FUZZY_SKIP_LEN) {
    const maxDist = Math.min(2, Math.floor(Math.min(qt.length, candidateTok.length) / 3));
    if (maxDist >= 1 && levenshtein(qt, candidateTok) <= maxDist) return 0.7;
  }
  return 0;
}

/**
 * Instant, deterministic Category & Sub-Category predictor grounded primarily in
 * the user's own past transactions, falling back to English/Tanglish keywords.
 */
export function predictTransactionCategory(input: PredictCategoryInput): CategoryPredictionResult {
  const { text, itemNames = [], type, transactions, categories, subCategoriesMap = {} } = input;
  if (type === 'transfer' || categories.length === 0) {
    return { best: null, alternatives: [] };
  }

  const cleanItems = itemNames.map((n) => n.trim()).filter((n) => n.length >= 2);
  const combinedRaw = [text.trim(), ...cleanItems].filter(Boolean).join(' ');
  const qNorm = normalizeText(text);
  const qTokens = tokenize(combinedRaw);
  const itemTokenSet = new Set(tokenize(cleanItems.join(' ')));

  if (!qNorm && qTokens.length === 0) {
    return { best: null, alternatives: [] };
  }

  const now = input.now ?? Date.now();
  const buckets = new Map<string, CandidateBucket>();

  // Scan recent non-deleted transactions matching same type (most recent first)
  let scanned = 0;
  for (let i = transactions.length - 1; i >= 0 && scanned < MAX_HISTORY_TXNS; i--) {
    const tx = transactions[i];
    if (!tx || tx.deletedAt || tx.type !== type) continue;
    const resolvedCat = resolveExistingCategory(tx.category, categories);
    if (!resolvedCat) continue;
    scanned += 1;

    const noteNorm = normalizeText(tx.notes || '');
    const subNorm = normalizeText(tx.subCategory || '');
    const txItemNames = (tx.items || []).map((it) => it.name).filter(Boolean).join(' ');
    const txNoteTokens = tokenize(`${tx.notes || ''} ${tx.subCategory || ''} ${tx.category || ''}`);
    const txItemTokens = tokenize(txItemNames);

    let overlapScore = 0;
    let matchedQueryTokens = 0;
    let hasExactPhrase = false;
    let hasItemHit = false;

    if (qNorm.length >= 3 && noteNorm.length >= 3) {
      if (noteNorm === qNorm) {
        overlapScore += 4.2;
        hasExactPhrase = true;
      } else if (noteNorm.startsWith(qNorm) || qNorm.startsWith(noteNorm)) {
        overlapScore += 3.0;
        hasExactPhrase = qNorm.length >= 4 && noteNorm.length >= 4;
      } else if (noteNorm.includes(qNorm) || (noteNorm.length >= 4 && qNorm.includes(noteNorm))) {
        overlapScore += 2.2;
      }
    }

    if (qNorm.length >= 3 && subNorm.length >= 3) {
      if (subNorm === qNorm) {
        overlapScore += 3.0;
        hasExactPhrase = true;
      } else if (subNorm.includes(qNorm) || qNorm.includes(subNorm)) {
        overlapScore += 1.6;
      }
    }

    for (const qt of qTokens) {
      let bestTok = 0;
      for (const ct of txNoteTokens) {
        const w = tokenMatchWeight(qt, ct);
        if (w > bestTok) bestTok = w;
        if (bestTok === 1) break;
      }
      if (bestTok < 1 && txItemTokens.length > 0) {
        for (const itTok of txItemTokens) {
          const w = tokenMatchWeight(qt, itTok);
          if (w > bestTok) {
            bestTok = w;
            hasItemHit = true;
          }
          if (bestTok === 1) break;
        }
      }
      if (bestTok > 0) {
        // Slight boost when the query token came directly from an itemized row
        overlapScore += bestTok * (itemTokenSet.has(qt) ? 1.15 : 1.0);
        matchedQueryTokens += 1;
      }
    }

    if (overlapScore <= 0.45) continue;

    // Normalize bonus when all meaningful typed words match
    const coverage = qTokens.length > 0 ? matchedQueryTokens / qTokens.length : 1;
    const ts = Date.parse(tx.timestamp) || now;
    const daysAgo = Math.max(0, (now - ts) / 86_400_000);
    const recency = Math.max(0.25, Math.exp(-daysAgo / 90));
    const weighted = overlapScore * (0.65 + 0.35 * coverage) * (0.55 + 0.45 * recency);

    const subKey = (tx.subCategory || '').trim();
    const key = `${resolvedCat.toLowerCase()}::${subKey.toLowerCase()}`;
    const prev = buckets.get(key) || {
      category: resolvedCat,
      subCategory: subKey || undefined,
      score: 0,
      hits: 0,
      bestTxWeight: 0,
      matchedNote: undefined,
      hasItemHit: false,
      hasExactPhrase: false,
      exactRecency: 0,
    };

    prev.score += weighted;
    prev.hits += 1;
    if (weighted > prev.bestTxWeight) {
      prev.bestTxWeight = weighted;
      prev.matchedNote = (tx.notes || txItemNames || tx.subCategory || '').trim().slice(0, 48) || undefined;
    }
    if (hasItemHit) prev.hasItemHit = true;
    if (hasExactPhrase) {
      prev.hasExactPhrase = true;
      prev.exactRecency = Math.max(prev.exactRecency, recency);
    }
    buckets.set(key, prev);
  }

  // Score history candidates
  const ranked: CategorySuggestion[] = [];
  for (const b of buckets.values()) {
    const freqBoost = 1 + Math.min(0.45, Math.log1p(b.hits) * 0.16);
    const finalScore = b.bestTxWeight * freqBoost + (b.hasExactPhrase ? 1.2 : 0);
    let conf = b.hasExactPhrase
      ? Math.min(0.98, 0.8 + Math.min(0.18, b.hits * 0.04 + b.exactRecency * 0.06))
      : Math.min(0.95, 0.5 + finalScore * 0.2);
    conf = Math.round(conf * 100) / 100;

    if (conf < 0.42) continue;
    const label = b.subCategory ? `${b.category} › ${b.subCategory}` : b.category;
    ranked.push({
      category: b.category,
      subCategory: b.subCategory,
      confidence: conf,
      source: b.hasItemHit && !b.hasExactPhrase ? 'history_item' : 'history',
      hits: b.hits,
      matchedNote: b.matchedNote,
      reason: `Matched ${b.hits} past txn${b.hits === 1 ? '' : 's'} → ${label}`,
    });
  }

  // Add direct user sub-category matches (when a sub-category name appears in typed notes)
  for (const [cat, subs] of Object.entries(subCategoriesMap)) {
    const resolvedCat = resolveExistingCategory(cat, categories);
    if (!resolvedCat) continue;
    for (const sub of subs) {
      const subNorm = normalizeText(sub);
      const subToks = tokenize(sub);
      if (subToks.length === 0) continue;
      let hitCount = 0;
      for (const qt of qTokens) {
        if (subToks.some((st) => tokenMatchWeight(qt, st) >= 0.82)) hitCount += 1;
      }
      const phraseHit = qNorm.length >= 3 && (subNorm === qNorm || subNorm.includes(qNorm) || qNorm.includes(subNorm));
      if (!phraseHit && hitCount === 0) continue;
      const already = ranked.some(
        (r) =>
          r.category.toLowerCase() === resolvedCat.toLowerCase() &&
          (r.subCategory || '').toLowerCase() === sub.toLowerCase()
      );
      if (already) continue;
      const conf = phraseHit ? 0.78 : Math.min(0.74, 0.56 + hitCount * 0.08);
      ranked.push({
        category: resolvedCat,
        subCategory: sub,
        confidence: Math.round(conf * 100) / 100,
        source: 'keyword',
        reason: `Matches sub-category "${sub}"`,
      });
    }
  }

  // Keyword dictionary fallback (mapped to the user's real categories & sub-categories)
  const kwMatches: Array<{ cat: string; sub?: string; hits: number; matchedKey: string }> = [];
  for (const rule of KEYWORD_CATEGORY_MAP) {
    if (rule.txType && rule.txType !== type) continue;
    let hits = 0;
    let firstKey = '';
    for (const qt of qTokens) {
      if (rule.keys.some((k) => k === qt || (k.length >= 4 && qt.length >= 4 && qt.startsWith(k)))) {
        hits += 1;
        if (!firstKey) firstKey = qt;
      }
    }
    if (hits === 0) continue;
    const realCat = resolveExistingCategory(rule.category, categories);
    if (!realCat) continue;
    const realSub = resolveExistingSubCategory(realCat, rule.subCategory, qTokens, subCategoriesMap);
    kwMatches.push({ cat: realCat, sub: realSub, hits, matchedKey: firstKey });
  }
  kwMatches.sort((a, b) => b.hits - a.hits);

  for (const km of kwMatches) {
    const already = ranked.some(
      (r) =>
        r.category.toLowerCase() === km.cat.toLowerCase() &&
        (r.subCategory || '').toLowerCase() === (km.sub || '').toLowerCase()
    );
    if (already) continue;
    const conf = Math.min(0.76, 0.62 + km.hits * 0.06);
    ranked.push({
      category: km.cat,
      subCategory: km.sub,
      confidence: Math.round(conf * 100) / 100,
      source: 'keyword',
      reason: `Matched keyword "${km.matchedKey}"`,
    });
  }

  ranked.sort((a, b) => {
    // Strongly prefer real user history over static keyword fallbacks
    const histBonusA = a.source === 'history' || a.source === 'history_item' ? 0.14 : 0;
    const histBonusB = b.source === 'history' || b.source === 'history_item' ? 0.14 : 0;
    return b.confidence + histBonusB - (a.confidence + histBonusA);
  });

  // Dedupe by category+subCategory and cap alternatives
  const seen = new Set<string>();
  const unique: CategorySuggestion[] = [];
  for (const r of ranked) {
    const k = `${r.category.toLowerCase()}::${(r.subCategory || '').toLowerCase()}`;
    if (seen.has(k)) continue;
    seen.add(k);
    unique.push(r);
    if (unique.length >= 3) break;
  }

  return {
    best: unique[0] || null,
    alternatives: unique.slice(1),
  };
}

/**
 * Explicit opt-in Gemini classification fallback when local history has no confident hit.
 * Strictly constrained to the user's real categories & sub-categories.
 */
export async function suggestCategoryWithGemini(input: PredictCategoryInput): Promise<CategorySuggestion | null> {
  const cfg = loadOrbisAiConfig();
  const apiKey = cfg.geminiApiKey.trim();
  if (!apiKey) {
    throw new Error('Add a Gemini API key in ORBIS AI settings first.');
  }
  const text = [input.text.trim(), ...(input.itemNames || []).map((x) => x.trim())].filter(Boolean).join(', ');
  if (!text) return null;

  const model = cfg.geminiModel || DEFAULT_GEMINI_MODEL;
  const catSchemaLines = input.categories.map((c) => {
    const subs = input.subCategoriesMap?.[c] || [];
    return subs.length > 0 ? `- ${c}: [${subs.join(', ')}]` : `- ${c}`;
  });

  // Send compact recent history examples so Gemini learns the user's personal taxonomy
  const exampleLines: string[] = [];
  const seenEx = new Set<string>();
  for (let i = input.transactions.length - 1; i >= 0 && exampleLines.length < 18; i--) {
    const tx = input.transactions[i];
    if (!tx || tx.deletedAt || tx.type !== input.type || !tx.notes?.trim()) continue;
    const key = normalizeText(tx.notes);
    if (!key || seenEx.has(key)) continue;
    seenEx.add(key);
    exampleLines.push(`"${tx.notes.trim().slice(0, 40)}" -> ${tx.category}${tx.subCategory ? ` > ${tx.subCategory}` : ''}`);
  }

  const prompt = [
    `Classify this ${input.type} transaction description into the user's existing categories.`,
    `Reply ONLY with JSON: {"category":"...","subCategory":"...","confidence":0.0,"reason":"short reason"}`,
    `Pick "category" strictly from this list (and "subCategory" strictly from its brackets, or "" if none fits):`,
    ...catSchemaLines,
    ...(exampleLines.length > 0 ? ['', 'Past user examples (follow this pattern):', ...exampleLines] : []),
    '',
    `New description: "${text.slice(0, 160)}"`,
  ].join('\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    timeoutMs: 15_000,
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 160,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    if (res.status === 429) throw new Error('Gemini quota exceeded. Try again later.');
    throw new Error(`Gemini request failed (${res.status}).`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: GeminiUsageMetaPayload;
  };
  recordGeminiUsage({ feature: 'other', model, usageMetadata: json.usageMetadata });

  const rawText = json.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
  if (!rawText) return null;

  let parsed: { category?: string; subCategory?: string; confidence?: number; reason?: string };
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return null;
  }
  const realCat = parsed.category ? resolveExistingCategory(parsed.category, input.categories) : null;
  if (!realCat) return null;

  const validSubs = input.subCategoriesMap?.[realCat] || [];
  let realSub: string | undefined;
  if (parsed.subCategory?.trim() && validSubs.length > 0) {
    const subL = parsed.subCategory.trim().toLowerCase();
    realSub = validSubs.find((s) => s.toLowerCase() === subL);
  } else if (parsed.subCategory?.trim()) {
    realSub = parsed.subCategory.trim();
  }

  const conf = typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)
    ? Math.max(0.45, Math.min(0.95, parsed.confidence))
    : 0.78;

  return {
    category: realCat,
    subCategory: realSub,
    confidence: Math.round(conf * 100) / 100,
    source: 'gemini',
    reason: parsed.reason?.trim() || 'Gemini match from your categories',
  };
}
