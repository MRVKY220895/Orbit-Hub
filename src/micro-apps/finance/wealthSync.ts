import type { InsurancePolicy, OtherAsset, Transaction } from './types';

function addMonthsIso(isoDate: string | undefined, months: number): string {
  const base =
    isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)
      ? new Date(`${isoDate}T00:00:00`)
      : new Date();
  const safe = Number.isNaN(base.getTime()) ? new Date() : base;
  const origDay = safe.getDate();
  const next = new Date(safe.getFullYear(), safe.getMonth() + months, 1);
  const maxDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  next.setDate(Math.min(origDay, maxDay));
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(
    next.getDate()
  ).padStart(2, '0')}`;
}

function normalizeText(raw?: string): string {
  return (raw || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function meaningfulTokens(raw?: string): string[] {
  const stop = new Set(['the', 'and', 'for', 'my', 'our', 'plan', 'policy', 'account', 'fund', 'new']);
  return normalizeText(raw)
    .split(' ')
    .filter((t) => t.length >= 3 && !stop.has(t));
}

function buildTxnHaystack(txn: Transaction): string {
  return normalizeText(`${txn.category} ${txn.subCategory || ''} ${txn.notes || ''}`);
}

const ASSET_CLASS_TERMS: Record<OtherAsset['assetClass'], RegExp> = {
  Gold: /\b(gold|sgb|sovereign|bullion|jewel|jewellery|jewelry|tanishq|malabar|kalyan|bhima|grt)\b/,
  'EPF / PPF': /\b(epf|ppf|vpf|provident)\b/,
  'Fixed Deposit': /\b(fixed deposit|term deposit|fd)\b/,
  Stocks: /\b(stock|stocks|equity|shares|demat|zerodha|groww|upstox|angel|nifty|etf)\b/,
  'Real Estate / Other': /$^/,
};

const INSURANCE_TERMS =
  /\b(insurance|insure|policy|premium|lic|ergo|star health|bajaj allianz|icici lombard|hdfc life|max life|tata aia|sbi life|niva bupa|care health|term life|health cover|ulip)\b/;

export function getInsurancePeriodMonths(freq?: InsurancePolicy['paymentFrequency']): number {
  switch (freq) {
    case 'Monthly':
      return 1;
    case 'Quarterly':
      return 3;
    case 'Half-Yearly':
      return 6;
    default:
      return 12;
  }
}

export function getInsurancePeriodKey(
  isoTimestamp: string,
  freq?: InsurancePolicy['paymentFrequency']
): string {
  const d = new Date(isoTimestamp);
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const y = safe.getFullYear();
  const m = safe.getMonth() + 1;
  switch (freq) {
    case 'Monthly':
      return `${y}-${String(m).padStart(2, '0')}`;
    case 'Quarterly':
      return `${y}-Q${Math.ceil(m / 3)}`;
    case 'Half-Yearly':
      return `${y}-H${m <= 6 ? 1 : 2}`;
    default:
      return `${y}`;
  }
}

export function getInsuranceInstallmentAmount(pol: InsurancePolicy): number {
  const months = getInsurancePeriodMonths(pol.paymentFrequency);
  if (months === 1) return pol.monthlyPremium || Math.round(pol.annualPremium / 12);
  if (months === 3) return Math.round(pol.annualPremium / 4);
  if (months === 6) return Math.round(pol.annualPremium / 2);
  return Math.round(pol.annualPremium);
}

/**
 * Matches an expense transaction (e.g. Gold purchase, PPF deposit, FD, Stocks buy)
 * to the single best-matching OtherAsset and increments investedAmount & currentValue idempotently.
 */
export function syncTransactionToAssets(
  assets: OtherAsset[],
  txn: Transaction
): { assets: OtherAsset[]; syncedAssetName?: string } {
  if (!assets.length || txn.deletedAt || txn.type !== 'expense' || txn.amount <= 0) {
    return { assets };
  }
  const hay = buildTxnHaystack(txn);
  if (!hay) return { assets };

  let bestIdx = -1;
  let bestScore = 0;

  for (let i = 0; i < assets.length; i++) {
    const asset = assets[i];
    if (asset.lastSyncedTxnIds?.includes(txn.id)) continue;
    if (asset.linkedAccount && asset.linkedAccount !== txn.account) continue;

    let score = 0;
    const kw = normalizeText(asset.linkedKeyword);
    if (kw && hay.includes(kw)) {
      score += 10;
    }
    const classRegex = ASSET_CLASS_TERMS[asset.assetClass];
    if (classRegex && classRegex.test(hay)) {
      score += 4;
    }
    const nameTokens = meaningfulTokens(asset.name);
    for (const tok of nameTokens) {
      if (hay.includes(tok)) score += 3;
    }
    if (asset.linkedAccount && asset.linkedAccount === txn.account && score > 0) {
      score += 2;
    }

    if (score >= 4 && score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  if (bestIdx === -1) return { assets };

  const target = assets[bestIdx];
  const prevIds = target.lastSyncedTxnIds || [];
  const nextIds = [...prevIds.slice(-199), txn.id];
  const updated: OtherAsset = {
    ...target,
    investedAmount: Math.round(((target.investedAmount || 0) + txn.amount) * 100) / 100,
    currentValue: Math.round(((target.currentValue || 0) + txn.amount) * 100) / 100,
    lastSyncedTxnIds: nextIds,
  };

  return {
    assets: assets.map((a, idx) => (idx === bestIdx ? updated : a)),
    syncedAssetName: target.name,
  };
}

/**
 * Matches an insurance payment transaction to the single best-matching InsurancePolicy,
 * records its billing period as paid (idempotently), and advances nextPaymentDate.
 */
export function syncTransactionToInsurances(
  insurances: InsurancePolicy[],
  txn: Transaction
): { insurances: InsurancePolicy[]; syncedPolicyName?: string; periodKey?: string } {
  if (!insurances.length || txn.deletedAt || txn.type !== 'expense' || txn.amount <= 0) {
    return { insurances };
  }
  const hay = buildTxnHaystack(txn);
  if (!hay) return { insurances };

  const isInsuranceContext = INSURANCE_TERMS.test(hay);
  let bestIdx = -1;
  let bestScore = 0;

  for (let i = 0; i < insurances.length; i++) {
    const pol = insurances[i];
    const periodKey = getInsurancePeriodKey(txn.timestamp, pol.paymentFrequency);
    if (pol.lastPaidPeriods?.[periodKey]) continue;

    let score = 0;
    const polNum = normalizeText(pol.policyNumber);
    if (polNum && polNum.length >= 4 && hay.includes(polNum)) {
      score += 12;
    }
    const providerToks = meaningfulTokens(pol.provider);
    for (const tok of providerToks) {
      if (hay.includes(tok)) score += 3;
    }
    const nameToks = meaningfulTokens(pol.name);
    for (const tok of nameToks) {
      if (hay.includes(tok)) score += 4;
    }
    const personTok = normalizeText(pol.coveredPerson);
    if (personTok && personTok.length >= 3 && personTok !== 'self' && hay.includes(personTok)) {
      score += 2;
    }
    if (pol.paymentAccount && pol.paymentAccount === txn.account && isInsuranceContext) {
      score += 2;
    }
    const expected = getInsuranceInstallmentAmount(pol);
    if (isInsuranceContext && expected > 0) {
      const diffPct = Math.abs(txn.amount - expected) / expected;
      if (diffPct <= 0.15) score += 3;
    }

    // Require either an explicit policy/name match (>= 4) or insurance context + match (>= 5)
    const passes = score >= 12 || (isInsuranceContext && score >= 5) || (insurances.length === 1 && isInsuranceContext);
    if (passes && score >= bestScore) {
      bestScore = Math.max(score, 1);
      bestIdx = i;
    }
  }

  if (bestIdx === -1) return { insurances };

  const pol = insurances[bestIdx];
  const periodKey = getInsurancePeriodKey(txn.timestamp, pol.paymentFrequency);
  const months = getInsurancePeriodMonths(pol.paymentFrequency);
  const txnDateIso = txn.timestamp.slice(0, 10);
  const updated: InsurancePolicy = {
    ...pol,
    paymentAccount: pol.paymentAccount || txn.account,
    nextPaymentDate: addMonthsIso(pol.nextPaymentDate || txnDateIso, months),
    lastPaidPeriods: {
      ...(pol.lastPaidPeriods || {}),
      [periodKey]: txn.id,
    },
  };

  return {
    insurances: insurances.map((p, idx) => (idx === bestIdx ? updated : p)),
    syncedPolicyName: pol.name,
    periodKey,
  };
}

/**
 * Backfill helper: scans historical non-deleted transactions chronologically (oldest -> newest)
 * and syncs any not-yet-synced asset purchases & insurance payments idempotently.
 */
export function syncAllPastTransactionsToWealth(params: {
  transactions: Transaction[];
  assets: OtherAsset[];
  insurances: InsurancePolicy[];
}): {
  assets: OtherAsset[];
  insurances: InsurancePolicy[];
  assetSyncCount: number;
  insuranceSyncCount: number;
} {
  const ordered = [...params.transactions]
    .filter((t) => !t.deletedAt && t.type === 'expense' && t.amount > 0)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  let nextAssets = params.assets;
  let nextInsurances = params.insurances;
  let assetSyncCount = 0;
  let insuranceSyncCount = 0;

  for (const txn of ordered) {
    const ar = syncTransactionToAssets(nextAssets, txn);
    if (ar.syncedAssetName) {
      nextAssets = ar.assets;
      assetSyncCount += 1;
    }
    const ir = syncTransactionToInsurances(nextInsurances, txn);
    if (ir.syncedPolicyName) {
      nextInsurances = ir.insurances;
      insuranceSyncCount += 1;
    }
  }

  return { assets: nextAssets, insurances: nextInsurances, assetSyncCount, insuranceSyncCount };
}
