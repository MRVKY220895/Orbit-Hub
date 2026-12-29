import { parseQuantifiedQty } from '../../micro-apps/tasks/components/homeshop/groceryMaster';
import type { FinanceDatabase, TransactionType } from '../../micro-apps/finance/types';
import type { TasksDatabase } from '../../micro-apps/tasks/types';
import type { HabitsDatabase } from '../../micro-apps/habits/types';
import type {
  OrbisAction,
  OrbisAliasRule,
  OrbisHistoryStats,
  OrbisParsedResult,
} from './types';

const DEFAULT_CATEGORIES = [
  'Salary',
  'Refunds',
  'Rent',
  'Grocery',
  'Food',
  'Bills',
  'Transport',
  'Health',
  'Entertainment',
  'Shopping',
  'Savings',
  'Others',
];

const STOP_WORDS = new Set([
  'for', 'the', 'and', 'from', 'to', 'in', 'on', 'at', 'my', 'me', 'a', 'an', 'of',
  'rs', 'inr', 'usd', 'spent', 'spend', 'paid', 'pay', 'bought', 'buy', 'add', 'log',
  'record', 'expense', 'income', 'got', 'received', 'today', 'yesterday', 'tomorrow',
  'with', 'via', 'by', 'is', 'am', 'i', 'it', 'this', 'that', 'was', 'just', 'some',
  'please', 'can', 'you', 'orbis', 'rupees', 'rupee', 'bucks', 'amount', 'cost',
]);

/** Built-in English + Indian/Tanglish keyword fallback dictionary (used when history has no hit yet) */
export const KEYWORD_CATEGORY_MAP: Array<{
  keys: string[];
  category: string;
  subCategory?: string;
  txType?: TransactionType;
}> = [
  { keys: ['snack', 'snacks', 'tea', 'chai', 'coffee', 'filter', 'samosa', 'puff', 'puffs', 'bajji', 'bonda', 'cake', 'bakery', 'juice', 'biscuit', 'chips', 'chocolate', 'icecream', 'ice', 'lassi', 'shake'], category: 'Food', subCategory: 'Snacks' },
  { keys: ['breakfast', 'idli', 'idly', 'dosa', 'dosai', 'pongal', 'poori', 'upma', 'lunch', 'dinner', 'biryani', 'briyani', 'meals', 'hotel', 'restaurant', 'swiggy', 'zomato', 'food', 'pizza', 'burger', 'shawarma', 'parotta', 'noodles', 'maggi', 'tiffin'], category: 'Food' },
  { keys: ['milk', 'curd', 'paneer', 'egg', 'eggs', 'butter', 'cheese', 'bread'], category: 'Grocery', subCategory: 'Milk & Dairy' },
  { keys: ['veg', 'veggies', 'vegetable', 'vegetables', 'tomato', 'onion', 'potato', 'fruit', 'fruits', 'apple', 'banana', 'keerai', 'kootu', 'sabji'], category: 'Grocery', subCategory: 'Vegetables' },
  { keys: ['grocery', 'groceries', 'pantry', 'rice', 'arisi', 'dal', 'parupu', 'oil', 'sugar', 'salt', 'uppu', 'masala', 'soap', 'paste', 'detergent', 'blinkit', 'zepto', 'instamart', 'dmart', 'supermarket'], category: 'Grocery' },
  { keys: ['petrol', 'diesel', 'fuel', 'gas', 'ev', 'charge', 'charging', 'bike', 'car', 'uber', 'ola', 'rapido', 'auto', 'cab', 'taxi', 'metro', 'bus', 'train', 'irctc', 'flight', 'toll', 'parking', 'service', 'puncture', 'transport'], category: 'Transport' },
  { keys: ['eb', 'electricity', 'power', 'tneb', 'water', 'thanni', 'cylinder', 'lpg', 'wifi', 'internet', 'broadband', 'act', 'jio', 'airtel', 'vi', 'recharge', 'mobile', 'phone', 'bill', 'bills', 'dth', 'gasbill'], category: 'Bills' },
  { keys: ['rent', 'house', 'maintenance', 'maid', 'cook', 'driver', 'watchman', 'staff', 'salarystaff'], category: 'Rent' },
  { keys: ['movie', 'movies', 'cinema', 'ticket', 'netflix', 'prime', 'hotstar', 'spotify', 'ott', 'youtube', 'game', 'concert', 'outing', 'trip', 'entertainment'], category: 'Entertainment' },
  { keys: ['medicine', 'medicines', 'tablet', 'tablets', 'pharmacy', 'apollo', 'doctor', 'clinic', 'hospital', 'checkup', 'lab', 'scan', 'gym', 'protein', 'whey', 'health', 'dental', 'insurance'], category: 'Health' },
  { keys: ['shirt', 'pant', 'jeans', 'dress', 'saree', 'shoe', 'shoes', 'slipper', 'watch', 'amazon', 'flipkart', 'myntra', 'shopping', 'gift', 'gadget', 'earbuds', 'charger', 'laptop'], category: 'Shopping' },
  { keys: ['sip', 'mutual', 'mf', 'gold', 'fd', 'rd', 'ppf', 'nps', 'emergency', 'saving', 'savings', 'invest', 'investment', 'stocks'], category: 'Savings' },
  { keys: ['salary', 'paycheck', 'bonus', 'stipend', 'freelance', 'payout', 'dividend', 'interest'], category: 'Salary', txType: 'income' },
  { keys: ['refund', 'cashback', 'reimbursement', 'returned'], category: 'Refunds', txType: 'income' },
];

const APP_JUMPS: Array<{ keys: string[]; appId: string; label: string }> = [
  { keys: ['finance', 'finances', 'money', 'budget', 'ledger', 'accounts'], appId: 'finance', label: 'Finances' },
  { keys: ['task', 'tasks', 'lifedesk', 'life desk', 'calendar', 'grocery', 'pantry', 'notes', 'vault', 'pomodoro'], appId: 'tasks', label: 'Life Desk' },
  { keys: ['habit', 'habits', 'gym', 'workout', 'fitness', 'run', 'running'], appId: 'habits', label: 'Habits & Fitness' },
  { keys: ['trip', 'trips', 'travel', 'planner', 'event', 'events'], appId: 'travel', label: 'Planner' },
  { keys: ['game', 'games', 'arcade', 'tetris', 'snake'], appId: 'arcade', label: 'Arcade' },
  { keys: ['community', 'bug', 'bugs', 'roadmap', 'thread', 'threads'], appId: 'community', label: 'Community' },
];

function makeId(prefix = 'orb'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function todayIso(base = new Date()): string {
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(
    base.getDate()
  ).padStart(2, '0')}`;
}

function addDaysIso(days: number, base = new Date()): string {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + days);
  return todayIso(d);
}

export function normalizeText(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function tokenize(s: string): string[] {
  return normalizeText(s)
    .split(' ')
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return dp[n];
}

function fuzzyMatchBest(query: string, candidates: string[], maxDist = 2): string | undefined {
  const q = normalizeText(query);
  if (!q) return undefined;
  let best: string | undefined;
  let bestScore = Infinity;
  for (const c of candidates) {
    const cn = normalizeText(c);
    if (!cn) continue;
    if (cn === q) return c;
    if (cn.includes(q) || q.includes(cn)) {
      const score = Math.abs(cn.length - q.length) * 0.25;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
      continue;
    }
    const dist = levenshtein(q, cn);
    const limit = Math.min(maxDist, Math.max(1, Math.floor(Math.min(q.length, cn.length) / 3)));
    if (dist <= limit && dist < bestScore) {
      bestScore = dist;
      best = c;
    }
  }
  return best;
}

/** Build a lightweight in-memory statistical index strictly from the active profile's local DBs */
export function buildOrbisHistory(
  fin: FinanceDatabase | null,
  tasks: TasksDatabase | null,
  habits: HabitsDatabase | null
): OrbisHistoryStats {
  const catSet = new Set<string>(DEFAULT_CATEGORIES);
  for (const c of fin?.customCategories || []) catSet.add(c);
  for (const tx of fin?.transactions || []) if (tx.category) catSet.add(tx.category);
  for (const env of fin?.paydayPlan?.envelopes || []) if (env.category) catSet.add(env.category);

  const subCategoriesMap: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(fin?.subCategories || {})) {
    subCategoriesMap[k] = [...v];
  }
  for (const tx of fin?.transactions || []) {
    if (tx.category && tx.subCategory) {
      const arr = subCategoriesMap[tx.category] || [];
      if (!arr.includes(tx.subCategory)) arr.push(tx.subCategory);
      subCategoriesMap[tx.category] = arr;
    }
  }

  const accounts = (fin?.accounts || []).map((a) => a.name);
  const hubAccount = fin?.paydayPlan?.hubAccount || accounts[0] || 'Cash';

  const tokenBuckets = new Map<
    string,
    Map<string, { category: string; subCategory?: string; account: string; txType: TransactionType; score: number; hits: number }>
  >();
  const categoryAccountCounts = new Map<string, Map<string, number>>();
  const now = Date.now();

  for (const tx of fin?.transactions || []) {
    if (tx.deletedAt) continue;
    const ts = Date.parse(tx.timestamp) || now;
    const daysAgo = Math.max(0, (now - ts) / 86_400_000);
    const recencyWeight = Math.max(0.25, Math.exp(-daysAgo / 90));

    // Track most frequent account per category
    if (tx.category && tx.account) {
      const accMap = categoryAccountCounts.get(tx.category) || new Map<string, number>();
      accMap.set(tx.account, (accMap.get(tx.account) || 0) + recencyWeight);
      categoryAccountCounts.set(tx.category, accMap);
    }

    const tokens = tokenize(`${tx.notes || ''} ${tx.subCategory || ''} ${tx.category || ''}`);
    for (const tok of tokens) {
      const m = tokenBuckets.get(tok) || new Map();
      const key = `${tx.type}::${tx.category}::${tx.subCategory || ''}::${tx.account}`;
      const prev = m.get(key) || {
        category: tx.category,
        subCategory: tx.subCategory,
        account: tx.account,
        txType: tx.type,
        score: 0,
        hits: 0,
      };
      prev.score += recencyWeight;
      prev.hits += 1;
      m.set(key, prev);
      tokenBuckets.set(tok, m);
    }
  }

  const tokenMap: OrbisHistoryStats['tokenMap'] = new Map();
  for (const [tok, inner] of tokenBuckets.entries()) {
    const sorted = Array.from(inner.values()).sort((a, b) => b.score - a.score);
    tokenMap.set(tok, sorted);
  }

  const groceryMap = new Map<string, { id: string; name: string; category: string }>();
  for (const g of tasks?.groceryMasterItems || []) {
    groceryMap.set(normalizeText(g.name), { id: g.id, name: g.name, category: g.category });
  }
  for (const g of tasks?.groceryItems || []) {
    groceryMap.set(normalizeText(g.name), { id: g.id, name: g.name, category: g.category });
  }

  return {
    categories: Array.from(catSet),
    subCategoriesMap,
    accounts,
    hubAccount,
    tokenMap,
    categoryAccountCounts,
    groceryNames: Array.from(groceryMap.values()),
    habitNames: (habits?.habits || []).map((h) => ({ id: h.id, name: h.name })),
  };
}

/** Extract amount from natural strings: 50rs, rs 50, ₹50, 50/-, 1.5k, $12.50 */
export function extractAmount(raw: string): { amount: number; matched: string } | null {
  const patterns: RegExp[] = [
    /(?:₹|\brs\.?\s*|\binr\s*|\$)\s*(\d[\d,]*(?:\.\d{1,2})?)(\s*k)?\b/i,
    /\b(\d[\d,]*(?:\.\d{1,2})?)(\s*k)?\s*(?:rs\.?|rupees?|inr|\$)\b/i,
    /\b(\d[\d,]*(?:\.\d{1,2})?)(\s*k)?\s*\/-(?=\s|$|[.,;])/i,
    /\b(?:spent|paid|got|received|earned|move|moved|transfer|transferred|send|sent)\s+(\d[\d,]*(?:\.\d{1,2})?)(\s*k)?\b/i,
  ];
  for (const re of patterns) {
    const m = raw.match(re);
    if (m) {
      let val = Number(m[1].replace(/,/g, ''));
      if (m[2] && m[2].trim().toLowerCase() === 'k') val *= 1000;
      if (Number.isFinite(val) && val > 0) return { amount: Math.round(val * 100) / 100, matched: m[0] };
    }
  }
  return null;
}

/** Extract date & optional HH:mm time from natural text */
export function extractDateTime(raw: string, now = new Date()): { date: string; time?: string } {
  const lower = raw.toLowerCase();
  let date = todayIso(now);

  if (/\byesterday\b/.test(lower)) date = addDaysIso(-1, now);
  else if (/\btomorrow\b|\btmrw\b/.test(lower)) date = addDaysIso(1, now);
  else {
    const inDays = lower.match(/\bin\s+(\d{1,3})\s+days?\b/);
    if (inDays) {
      date = addDaysIso(Number(inDays[1]), now);
    } else {
      const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      const dayMatch = lower.match(/\b(?:next\s+)?(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day)?\b/);
      if (dayMatch) {
        const idx = weekdays.findIndex((d) => d.startsWith(dayMatch[1].slice(0, 3)));
        if (idx >= 0) {
          let delta = (idx - now.getDay() + 7) % 7;
          if (delta === 0) delta = 7;
          date = addDaysIso(delta, now);
        }
      } else {
        const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
        const monDay = lower.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})\b/);
        const dayMon = lower.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/);
        if (monDay || dayMon) {
          const mStr = monDay ? monDay[1] : dayMon![2];
          const dNum = Number(monDay ? monDay[2] : dayMon![1]);
          const mIdx = months.indexOf(mStr.slice(0, 3));
          if (mIdx >= 0 && dNum >= 1 && dNum <= 31) {
            const candidate = new Date(now.getFullYear(), mIdx, dNum);
            if (candidate.getTime() < now.getTime() - 86_400_000) candidate.setFullYear(now.getFullYear() + 1);
            date = todayIso(candidate);
          }
        }
      }
    }
  }

  let time: string | undefined;
  const tm = lower.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  if (tm) {
    let h = Number(tm[1]);
    const min = Number(tm[2] || '0');
    if (tm[3] === 'pm' && h < 12) h += 12;
    if (tm[3] === 'am' && h === 12) h = 0;
    if (h >= 0 && h < 24 && min >= 0 && min < 60) {
      time = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    }
  } else {
    const tm24 = lower.match(/\bat\s+(\d{1,2}):(\d{2})\b/);
    if (tm24) {
      const h = Number(tm24[1]);
      const min = Number(tm24[2]);
      if (h >= 0 && h < 24 && min >= 0 && min < 60) {
        time = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
      }
    }
  }

  return { date, time };
}

function pickBestAccount(
  raw: string,
  history: OrbisHistoryStats,
  category?: string
): string {
  const lower = normalizeText(raw);
  // 1. Explicit "from/via/using/in <account>"
  const fromM = lower.match(/\b(?:from|via|using|through|card)\s+([a-z0-9\s]{2,24})/);
  if (fromM) {
    const seg = fromM[1].split(' ').slice(0, 3).join(' ');
    const found = fuzzyMatchBest(seg, history.accounts, 2);
    if (found) return found;
  }
  // 2. Direct substring match of any existing account name
  for (const acc of history.accounts) {
    const an = normalizeText(acc);
    if (an.length >= 2 && lower.includes(an)) return acc;
  }
  // 3. Most-used account for that category in history
  if (category) {
    const accMap = history.categoryAccountCounts.get(category);
    if (accMap && accMap.size > 0) {
      let bestAcc = history.hubAccount;
      let bestW = -1;
      for (const [acc, w] of accMap.entries()) {
        if (w > bestW) {
          bestW = w;
          bestAcc = acc;
        }
      }
      return bestAcc;
    }
  }
  return history.hubAccount;
}

function predictCategory(
  raw: string,
  history: OrbisHistoryStats,
  aliases: OrbisAliasRule[]
): {
  category: string;
  subCategory?: string;
  account?: string;
  txType: TransactionType;
  confidence: number;
  reason: string;
  sourceToken?: string;
} {
  const tokens = tokenize(raw);
  const norm = normalizeText(raw);

  // 1. Self-learned alias rules (highest priority)
  const sortedAliases = [...aliases].sort((a, b) => b.token.length - a.token.length);
  for (const rule of sortedAliases) {
    const rt = normalizeText(rule.token);
    if (rt && (norm.includes(rt) || tokens.includes(rt))) {
      return {
        category: rule.category,
        subCategory: rule.subCategory,
        account: rule.account,
        txType: rule.txType || 'expense',
        confidence: 0.99,
        reason: `Learned from your correction ("${rule.token}")`,
        sourceToken: rule.token,
      };
    }
  }

  // 2. Personal transaction history frequency index
  for (const tok of tokens) {
    const candidates = history.tokenMap.get(tok);
    if (candidates && candidates.length > 0) {
      const top = candidates[0];
      const conf = Math.min(0.96, 0.72 + top.hits * 0.05);
      return {
        category: top.category,
        subCategory: top.subCategory,
        account: top.account,
        txType: top.txType,
        confidence: conf,
        reason: `Learned from ${top.hits} past ${top.hits === 1 ? 'entry' : 'entries'} ("${tok}")`,
        sourceToken: tok,
      };
    }
  }

  // 3. Built-in English + Indian/Tanglish keyword map (mapped to user's actual category names when possible)
  for (const tok of tokens) {
    for (const entry of KEYWORD_CATEGORY_MAP) {
      if (entry.keys.includes(tok)) {
        const matchedCat =
          fuzzyMatchBest(entry.category, history.categories, 1) || entry.category;
        const userSubs = history.subCategoriesMap[matchedCat] || [];
        const matchedSub = entry.subCategory
          ? fuzzyMatchBest(entry.subCategory, userSubs, 1) || entry.subCategory
          : undefined;
        return {
          category: matchedCat,
          subCategory: matchedSub,
          txType: entry.txType || 'expense',
          confidence: 0.84,
          reason: `Matched keyword "${tok}" → ${matchedCat}`,
          sourceToken: tok,
        };
      }
    }
  }

  // 4. Fuzzy match directly against user's category & sub-category names (handles typos like "grocry", "snck")
  for (const tok of tokens) {
    const catHit = fuzzyMatchBest(tok, history.categories, 2);
    if (catHit) {
      return {
        category: catHit,
        txType: catHit.toLowerCase() === 'salary' || catHit.toLowerCase() === 'refunds' ? 'income' : 'expense',
        confidence: 0.78,
        reason: `Matched your category "${catHit}"`,
        sourceToken: tok,
      };
    }
    for (const [cat, subs] of Object.entries(history.subCategoriesMap)) {
      const subHit = fuzzyMatchBest(tok, subs, 1);
      if (subHit) {
        return {
          category: cat,
          subCategory: subHit,
          txType: 'expense',
          confidence: 0.82,
          reason: `Matched your sub-category "${cat} › ${subHit}"`,
          sourceToken: tok,
        };
      }
    }
  }

  return {
    category: fuzzyMatchBest('Others', history.categories, 1) || history.categories[0] || 'Others',
    txType: 'expense',
    confidence: 0.45,
    reason: 'Default category — edit to teach ORBIS',
    sourceToken: tokens[0],
  };
}

function cleanNoteText(raw: string, matchedAmount: string): string {
  return raw
    .replace(matchedAmount, ' ')
    .replace(/\b(spent|paid|bought|got|received|earned|add|log|record|expense|income|for|from|via|using|today|yesterday|tomorrow|tmrw)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseSingleClause(
  clause: string,
  history: OrbisHistoryStats,
  aliases: OrbisAliasRule[],
  now: Date
): OrbisParsedResult | null {
  const raw = clause.trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();

  // --- QUERY INTENTS ---
  if (/^(what('?s| is)?\s+(my\s+)?)?(total\s+)?balance\b|\bhow much (money )?do i have\b/i.test(lower)) {
    const acc = history.accounts.find((a) => lower.includes(normalizeText(a)));
    return { intent: 'query', actions: [], queryKind: 'balance', queryParam: acc };
  }
  if (/\b(need to buy|out of stock|shopping list|grocery list|what.*buy)\b/i.test(lower) && !extractAmount(raw) && !/^(buy|add)\s+\d/i.test(lower)) {
    return { intent: 'query', actions: [], queryKind: 'grocery_needed' };
  }
  if (/\b(due today|what.*due|today'?s tasks|today'?s reminders|my reminders|my schedule)\b/i.test(lower)) {
    return { intent: 'query', actions: [], queryKind: 'due_today' };
  }
  if (/\b(habits? (today|left|done|status)|my habits)\b/i.test(lower)) {
    return { intent: 'query', actions: [], queryKind: 'habits_today' };
  }
  if (/\b(next trip|upcoming trip|when.*trip)\b/i.test(lower)) {
    return { intent: 'query', actions: [], queryKind: 'next_trip' };
  }
  const spendQ = lower.match(/\b(?:how much|total).*?(?:spent|spend|expense)s?(?:\s+on\s+([a-z\s]+?))?(?:\s+(this month|last month|today))?\??$/i);
  if (spendQ || /^(?:spent|spend)\s+(?:on\s+)?([a-z]+)\??$/i.test(lower)) {
    const catRaw = (spendQ?.[1] || lower.match(/on\s+([a-z]+)/)?.[1] || '').trim();
    const whenRaw = spendQ?.[2] || 'this month';
    const d = new Date(now.getTime());
    if (whenRaw === 'last month') d.setMonth(d.getMonth() - 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const matchedCat = catRaw ? fuzzyMatchBest(catRaw, history.categories, 2) || catRaw : undefined;
    return {
      intent: 'query',
      actions: [],
      queryKind: matchedCat ? 'spend_category' : 'spend_month',
      queryParam: matchedCat,
      queryMonth: monthKey,
    };
  }

  // --- TRANSFER ---
  const amtObj = extractAmount(raw);
  const transferMatch = lower.match(/\b(?:move|moved|transfer|transferred|send|sent)\b.*\bfrom\s+([a-z0-9\s]{2,22}?)\s+to\s+([a-z0-9\s]{2,22})/i);
  if (amtObj && transferMatch) {
    const fromAcc = fuzzyMatchBest(transferMatch[1], history.accounts, 2) || transferMatch[1].trim();
    const toAcc = fuzzyMatchBest(transferMatch[2], history.accounts, 2) || transferMatch[2].trim();
    const { date } = extractDateTime(raw, now);
    return {
      intent: 'action',
      actions: [
        {
          id: makeId('tx'),
          kind: 'add_transaction',
          txType: 'transfer',
          amount: amtObj.amount,
          category: 'Transfer',
          account: fromAcc,
          toAccount: toAcc,
          notes: `Transfer ${fromAcc} → ${toAcc}`,
          date,
          confidence: 0.94,
          reason: `Detected transfer from ${fromAcc} to ${toAcc}`,
        },
      ],
    };
  }

  // --- RUN LOG ---
  const runMatch = lower.match(/\b(?:ran|run|jog|jogged)\s+(\d+(?:\.\d+)?)\s*(?:km|kms|k)\b(?:\s*(?:in|for)\s*(\d+(?:\.\d+)?)\s*(?:m|min|mins|minutes?))?/i);
  if (runMatch) {
    const km = Number(runMatch[1]);
    const mins = runMatch[2] ? Number(runMatch[2]) : Math.round(km * 6);
    const { date } = extractDateTime(raw, now);
    return {
      intent: 'action',
      actions: [
        {
          id: makeId('run'),
          kind: 'log_run',
          distanceKm: km,
          durationMin: mins,
          date,
          confidence: 0.93,
          reason: `Detected ${km} km run (${mins} min)`,
        },
      ],
    };
  }

  // --- REMINDER ---
  const remMatch = raw.match(/^(?:remind\s+me\s+(?:to\s+)?|reminder[:\s]+)(.+)$/i);
  if (remMatch) {
    const { date, time } = extractDateTime(remMatch[1], now);
    const cleanTitle = remMatch[1]
      .replace(/\b(today|tomorrow|tmrw|next\s+\w+|at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?|in\s+\d+\s+days?)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    return {
      intent: 'action',
      actions: [
        {
          id: makeId('rem'),
          kind: 'add_reminder',
          title: cleanTitle || remMatch[1].trim(),
          date,
          time,
          confidence: 0.92,
          reason: `Calendar reminder for ${date}${time ? ` at ${time}` : ''}`,
        },
      ],
    };
  }

  // --- TASK ---
  const taskMatch = raw.match(/^(?:task|todo|to-do|add task)[:\s]+(.+)$/i);
  if (taskMatch) {
    const { date } = extractDateTime(taskMatch[1], now);
    const hasExplicitDate = /\b(today|tomorrow|tmrw|next\s+\w+|in\s+\d+\s+days?|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(taskMatch[1]);
    const cleanTitle = taskMatch[1]
      .replace(/\b(urgent|high priority|today|tomorrow|tmrw|due)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    return {
      intent: 'action',
      actions: [
        {
          id: makeId('tsk'),
          kind: 'add_task',
          title: cleanTitle || taskMatch[1].trim(),
          dueDate: hasExplicitDate ? date : undefined,
          priority: /\burgent|asap\b/i.test(raw) ? 'urgent' : /\bhigh\b/i.test(raw) ? 'high' : 'medium',
          workspace: /\bwork|office|client|meeting\b/i.test(raw) ? 'work' : 'personal',
          confidence: 0.9,
          reason: 'New task in Life Desk',
        },
      ],
    };
  }

  // --- HABIT CHECK-OFF ---
  const habitVerb = /\b(done|completed|finished|checked)\b/i.test(lower);
  if (habitVerb && history.habitNames.length > 0 && !amtObj) {
    const hit = history.habitNames.find((h) => lower.includes(normalizeText(h.name)));
    if (hit) {
      return {
        intent: 'action',
        actions: [
          {
            id: makeId('hab'),
            kind: 'toggle_habit',
            habitId: hit.id,
            habitName: hit.name,
            date: todayIso(now),
            confidence: 0.92,
            reason: `Mark habit "${hit.name}" done for today`,
          },
        ],
      };
    }
  }

  // --- GROCERY / PANTRY ---
  const groceryMatch = raw.match(/^(?:buy|need to buy|out of stock|low on|add to (?:pantry|grocery|groceries|list)|pantry|grocery)[:\s]+(.+)$/i);
  if (groceryMatch && !amtObj) {
    const body = groceryMatch[1].trim();
    const qtyHit = body.match(/^(\d+(?:\.\d+)?(?:\s*\/\s*\d+)?\s*(?:kg|kgs|g|gm|grm|l|ltr|ml|nos|pkt|pck|packet|doz|dozen|btl|box|bag)?)\s+(.+)$/i);
    const parsedQty = qtyHit ? parseQuantifiedQty(qtyHit[1]) : { qty: '', qtyUnit: '' as const, qtyValue: undefined };
    const itemNameRaw = (qtyHit ? qtyHit[2] : body).trim();
    const existing = history.groceryNames.find(
      (g) => normalizeText(g.name) === normalizeText(itemNameRaw)
    ) || history.groceryNames.find((g) => levenshtein(normalizeText(g.name), normalizeText(itemNameRaw)) <= 2);
    const stockStatus = /\blow on\b/i.test(lower) ? 'running_low' : 'out_of_stock';
    return {
      intent: 'action',
      actions: [
        {
          id: makeId('grc'),
          kind: 'add_grocery',
          name: existing?.name || itemNameRaw.charAt(0).toUpperCase() + itemNameRaw.slice(1),
          qty: parsedQty.qty,
          qtyValue: parsedQty.qtyValue,
          qtyUnit: parsedQty.qtyUnit,
          category: existing?.category || 'Food',
          stockStatus,
          existingId: existing?.id,
          confidence: existing ? 0.95 : 0.85,
          reason: existing ? `Matched pantry item "${existing.name}" → Need to Buy` : 'New item in Pantry → Need to Buy',
        },
      ],
    };
  }

  // --- FINANCE EXPENSE / INCOME (e.g. "50rs for Snack", "paid 600 petrol from HDFC") ---
  if (amtObj) {
    const pred = predictCategory(raw, history, aliases);
    const isIncome =
      pred.txType === 'income' ||
      /\b(received|got|earned|salary|refund|cashback|bonus|income)\b/i.test(lower);
    const account = pred.account && history.accounts.includes(pred.account)
      ? pred.account
      : pickBestAccount(raw, history, pred.category);
    const { date } = extractDateTime(raw, now);
    const noteClean = cleanNoteText(raw, amtObj.matched);
    const noteFinal = noteClean ? noteClean.charAt(0).toUpperCase() + noteClean.slice(1) : pred.subCategory || pred.category;
    return {
      intent: 'action',
      actions: [
        {
          id: makeId('tx'),
          kind: 'add_transaction',
          txType: isIncome ? 'income' : 'expense',
          amount: amtObj.amount,
          category: pred.category,
          subCategory: pred.subCategory,
          account,
          notes: noteFinal,
          date,
          confidence: pred.confidence,
          reason: pred.reason,
          sourceToken: pred.sourceToken,
        },
      ],
    };
  }

  // --- NAVIGATION ---
  if (/^(open|go to|show)\s+/i.test(lower)) {
    const target = lower.replace(/^(open|go to|show)\s+/i, '').trim();
    for (const j of APP_JUMPS) {
      if (j.keys.some((k) => target.includes(k))) {
        return {
          intent: 'action',
          actions: [
            {
              id: makeId('nav'),
              kind: 'navigate',
              appId: j.appId,
              label: j.label,
              confidence: 0.9,
              reason: `Jump to ${j.label}`,
            },
          ],
        };
      }
    }
  }

  return null;
}

/**
 * Main entry point: parses single or multi-command natural text strictly locally.
 * Zero network calls, zero tokens, < 5ms execution.
 */
export function parseOrbisInput(
  input: string,
  history: OrbisHistoryStats,
  aliases: OrbisAliasRule[] = [],
  now = new Date()
): OrbisParsedResult {
  const trimmed = input.trim();
  if (!trimmed) return { intent: 'chat', actions: [] };

  // Split multi-commands cleanly on ";", " then ", or " and " only when BOTH sides parse to actions
  const parts = trimmed.split(/\s*;\s*|\s+\bthen\b\s+|\s+\band\b\s+/i).map((s) => s.trim()).filter(Boolean);
  if (parts.length > 1) {
    const multiActions: OrbisAction[] = [];
    let allActions = true;
    for (const p of parts) {
      const r = parseSingleClause(p, history, aliases, now);
      if (r && r.intent === 'action' && r.actions.length > 0) {
        multiActions.push(...r.actions);
      } else {
        allActions = false;
        break;
      }
    }
    if (allActions && multiActions.length > 1) {
      return { intent: 'action', actions: multiActions };
    }
  }

  const single = parseSingleClause(trimmed, history, aliases, now);
  if (single) return single;

  return { intent: 'chat', actions: [] };
}
