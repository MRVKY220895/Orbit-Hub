/**
 * Multi-currency formatting helper synced with the active Orbit Hub profile.
 * Defaults to INR / en-IN so existing Indian-rupee profiles render identically,
 * while USD / EUR / GBP / AED / SGD / JPY / CAD / AUD profiles format natively.
 */

const CURRENCY_META: Record<string, { symbol: string; locale: string; decimals: number }> = {
  INR: { symbol: '₹', locale: 'en-IN', decimals: 2 },
  USD: { symbol: '$', locale: 'en-US', decimals: 2 },
  EUR: { symbol: '€', locale: 'de-DE', decimals: 2 },
  GBP: { symbol: '£', locale: 'en-GB', decimals: 2 },
  AED: { symbol: 'AED ', locale: 'en-AE', decimals: 2 },
  SGD: { symbol: 'S$', locale: 'en-SG', decimals: 2 },
  JPY: { symbol: '¥', locale: 'ja-JP', decimals: 0 },
  CAD: { symbol: 'C$', locale: 'en-CA', decimals: 2 },
  AUD: { symbol: 'A$', locale: 'en-AU', decimals: 2 },
};

let activeCurrencyCode = 'INR';

export function setActiveCurrency(code?: string): void {
  const norm = (code || 'INR').trim().toUpperCase();
  activeCurrencyCode = norm in CURRENCY_META ? norm : norm || 'INR';
}

export function getActiveCurrency(): string {
  return activeCurrencyCode;
}

export function getCurrencySymbol(code?: string): string {
  const norm = (code || activeCurrencyCode || 'INR').trim().toUpperCase();
  return CURRENCY_META[norm]?.symbol ?? `${norm} `;
}

export function getCurrencyLocale(code?: string): string {
  const norm = (code || activeCurrencyCode || 'INR').trim().toUpperCase();
  return CURRENCY_META[norm]?.locale ?? 'en-US';
}

export function formatMoney(
  amount: number,
  code?: string,
  options?: { compact?: boolean; decimals?: number }
): string {
  const norm = (code || activeCurrencyCode || 'INR').trim().toUpperCase();
  const meta = CURRENCY_META[norm];
  const sym = meta?.symbol ?? `${norm} `;
  const locale = meta?.locale ?? 'en-US';
  const defaultDecimals = meta?.decimals ?? 2;
  const decimals = options?.decimals ?? defaultDecimals;

  const safeAmt = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safeAmt);
  const sign = safeAmt < 0 ? '-' : '';

  if (options?.compact) {
    if (norm === 'INR') {
      if (abs >= 10_000_000) return `${sign}${sym}${(abs / 10_000_000).toFixed(2)}Cr`;
      if (abs >= 100_000) return `${sign}${sym}${(abs / 100_000).toFixed(2)}L`;
      if (abs >= 1_000) return `${sign}${sym}${(abs / 1_000).toFixed(1)}k`;
    } else {
      if (abs >= 1_000_000_000) return `${sign}${sym}${(abs / 1_000_000_000).toFixed(2)}B`;
      if (abs >= 1_000_000) return `${sign}${sym}${(abs / 1_000_000).toFixed(2)}M`;
      if (abs >= 1_000) return `${sign}${sym}${(abs / 1_000).toFixed(1)}k`;
    }
  }

  return `${sign}${sym}${abs.toLocaleString(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}
