import type { LiabilityItem } from './types';

// Polyfill ES2025 Uint8Array.prototype.toHex for Chromium < 140 / Electron 36
if (typeof (Uint8Array.prototype as unknown as { toHex?: () => string }).toHex !== 'function') {
  (Uint8Array.prototype as unknown as { toHex: (this: Uint8Array) => string }).toHex = function (this: Uint8Array) {
    let out = '';
    for (let i = 0; i < this.length; i++) {
      out += this[i].toString(16).padStart(2, '0');
    }
    return out;
  };
}

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

/** Parse Indian or standard comma-formatted numbers like "14,12,886.00" or "9,39,302.38" */
function parseIndianNumber(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const num = parseFloat(cleaned);
  return Number.isNaN(num) ? undefined : num;
}

/** Parse dates like "05-Aug-2029", "05-SEP-26", "21-08-2024", "2026-08-18" -> ISO YYYY-MM-DD */
function parseFlexibleDate(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const s = raw.trim();

  // Already ISO
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // DD-MMM-YYYY or DD-MMM-YY (e.g., 05-Aug-2029, 05-SEP-26)
  const m1 = s.match(/^(\d{1,2})[-/\s]([A-Za-z]{3})[-/\s](\d{2,4})$/);
  if (m1) {
    const day = parseInt(m1[1], 10);
    const mon = MONTH_MAP[m1[2].toLowerCase()];
    let yr = parseInt(m1[3], 10);
    if (yr < 100) yr += 2000;
    if (mon !== undefined) {
      return `${yr}-${String(mon + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // DD-MM-YYYY
  const m2 = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m2) {
    const day = parseInt(m2[1], 10);
    const mon = parseInt(m2[2], 10);
    const yr = parseInt(m2[3], 10);
    return `${yr}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  return undefined;
}

export async function extractTextFromPDF(file: File): Promise<string> {
  const [pdfjsLib, workerMod] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pages: string[] = [];
  // Extract first 2 pages + last 2 pages (summary is on page 1-2, bounced summary on last pages)
  const total = pdf.numPages;
  const indices = new Set<number>([1, Math.min(2, total), Math.max(1, total - 1), total]);
  for (const pageNum of Array.from(indices).sort((a, b) => a - b)) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    pages.push(strings.join(' '));
  }
  return pages.join('\n');
}

function matchAfter(text: string, patterns: RegExp[]): string | undefined {
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) return m[1].trim();
  }
  return undefined;
}

/**
 * Universal Bank Loan Statement PDF text parser (Kotak, HDFC, Axis, ICICI, SBI & generic formats)
 */
export function parseLoanStatementText(rawText: string): Partial<LiabilityItem> {
  const text = rawText.replace(/\s+/g, ' ');

  // Detect Lender
  let lender = 'Bank Loan';
  if (/kotak/i.test(text)) lender = 'Kotak Mahindra Bank';
  else if (/hdfc/i.test(text)) lender = 'HDFC Bank';
  else if (/axis\s*bank/i.test(text)) lender = 'Axis Bank';
  else if (/icici/i.test(text)) lender = 'ICICI Bank';
  else if (/state\s*bank|sbi/i.test(text)) lender = 'SBI';
  else if (/bajaj/i.test(text)) lender = 'Bajaj Finserv';

  const product = matchAfter(text, [
    /Product\s+([A-Za-z0-9\s\-/]+?)\s+(?:Loan Account|Account No|Loan Status)/i,
    /Loan Type\s*[:\-]?\s*([A-Za-z0-9\s\-/]+?)\s+(?:Loan|Account|Sanction)/i,
  ]);

  const accountNo = matchAfter(text, [
    /Loan Account No\.?\s*[:\-]?\s*([A-Z0-9]+)/i,
    /Account Number\s*[:\-]?\s*([A-Z0-9]+)/i,
    /Agreement No\.?\s*[:\-]?\s*([A-Z0-9]+)/i,
  ]);

  const originalAmount = parseIndianNumber(
    matchAfter(text, [
      /Loan Amount(?:\s+as per agreement)?\s*(?:\(in Rs\.?\))?\s*[:\-]?\s*([\d,]+\.\d{2}|[\d,]+)/i,
      /Disbursed Amount(?:\s+as on date)?\s*(?:\(in Rs\.?\))?\s*[:\-]?\s*([\d,]+\.\d{2}|[\d,]+)/i,
      /Sanctioned Amount\s*(?:\(in Rs\.?\))?\s*[:\-]?\s*([\d,]+\.\d{2}|[\d,]+)/i,
    ])
  );

  const outstandingPrincipal = parseIndianNumber(
    matchAfter(text, [
      /Principal Outstanding(?: Loan)? Amount\s*(?:\(in Rs\.?\))?\s*[:\-]?\s*([\d,]+\.\d{2}|[\d,]+)/i,
      /Outstanding Principal\s*(?:\(in Rs\.?\))?\s*[:\-]?\s*([\d,]+\.\d{2}|[\d,]+)/i,
      /Total payable as on date.*?\)\s*[:\-]?\s*([\d,]+\.\d{2}|[\d,]+)/i,
    ])
  );

  const principalPaid = parseIndianNumber(
    matchAfter(text, [
      /Principal Amount Paid\s*(?:\(in Rs\.?\))?\s*[:\-]?\s*([\d,]+\.\d{2}|[\d,]+)/i,
      /Principal Paid\s*(?:\(in Rs\.?\))?\s*[:\-]?\s*([\d,]+\.\d{2}|[\d,]+)/i,
    ])
  );

  const interestPaid = parseIndianNumber(
    matchAfter(text, [
      /Interest Amount Paid\s*(?:\(in Rs\.?\))?\s*[:\-]?\s*([\d,]+\.\d{2}|[\d,]+)/i,
      /Interest Paid\s*(?:\(in Rs\.?\))?\s*[:\-]?\s*([\d,]+\.\d{2}|[\d,]+)/i,
    ])
  );

  const interestRate = parseIndianNumber(
    matchAfter(text, [
      /Interest Rate(?:\s*\(as on date\))?\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*%/i,
      /Rate of Interest\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*%/i,
    ])
  );

  const monthlyEmi = parseIndianNumber(
    matchAfter(text, [
      /Installment Amount\s*(?:\(in Rs\.?\))?\s*[:\-]?\s*([\d,]+(?:\.\d{2})?)/i,
      /EMI Amount\s*(?:\(in Rs\.?\))?\s*[:\-]?\s*([\d,]+(?:\.\d{2})?)/i,
    ])
  );

  const totalTenureMonths = parseIndianNumber(
    matchAfter(text, [
      /Loan Tenure\s*(?:\(in months\))?\s*[:\-]?\s*(\d+)/i,
      /Total Tenure\s*[:\-]?\s*(\d+)/i,
    ])
  );

  const installmentsPaid = parseIndianNumber(
    matchAfter(text, [
      /Number of Installment Paid\s*[:\-]?\s*(\d+)/i,
      /Installments? Paid\s*[:\-]?\s*(\d+)/i,
      /EMIs? Paid\s*[:\-]?\s*(\d+)/i,
    ])
  );

  const installmentsRemaining = parseIndianNumber(
    matchAfter(text, [
      /Number of Installment Payable\s*[:\-]?\s*(\d+)/i,
      /Balance Loan Tenure\s*(?:\(in months\))?\s*[:\-]?\s*(\d+)/i,
      /Remaining Tenure\s*[:\-]?\s*(\d+)/i,
    ])
  );

  const startDate = parseFlexibleDate(
    matchAfter(text, [
      /Installment Start Date\s*[:\-]?\s*([0-9A-Za-z\-/]+)/i,
      /Loan Agreement Date\s*[:\-]?\s*([0-9A-Za-z\-/]+)/i,
    ])
  );

  const maturityDate = parseFlexibleDate(
    matchAfter(text, [
      /Loan Maturity Date\s*[:\-]?\s*([0-9A-Za-z\-/]+)/i,
      /Installment End Date\s*[:\-]?\s*([0-9A-Za-z\-/]+)/i,
    ])
  );

  const nextDueDate = parseFlexibleDate(
    matchAfter(text, [/Next Installment Due Date\s*[:\-]?\s*([0-9A-Za-z\-/]+)/i])
  );

  const statementAsOfDate = parseFlexibleDate(
    matchAfter(text, [
      /End Date\s*[:\-]?\s*([0-9A-Za-z\-/]+)/i,
      /as on\s+(\d{1,2}-[A-Za-z]{3}-\d{4})/i,
    ])
  );

  const bouncedCount = parseIndianNumber(
    matchAfter(text, [/No\.?\s*of Installment Bounced.*?SI\s+\d+\s+\d+\s+(\d+)/i])
  );

  const name = product ? `${product} (${lender.split(' ')[0]})` : `${lender} Loan`;

  const derivedPaid =
    principalPaid ??
    (originalAmount && outstandingPrincipal !== undefined
      ? Math.max(0, Math.round((originalAmount - outstandingPrincipal) * 100) / 100)
      : undefined);

  return {
    name,
    lender,
    accountNo,
    originalAmount,
    principalPaid: derivedPaid,
    interestPaid,
    outstandingPrincipal: outstandingPrincipal ?? originalAmount ?? 0,
    monthlyEmi: monthlyEmi ?? 0,
    interestRate: interestRate ?? 10,
    totalTenureMonths:
      totalTenureMonths ??
      (installmentsPaid !== undefined && installmentsRemaining !== undefined
        ? installmentsPaid + installmentsRemaining
        : undefined),
    installmentsPaid,
    installmentsRemaining,
    startDate,
    nextDueDate,
    maturityDate,
    statementAsOfDate,
    bouncedCount: bouncedCount ?? 0,
  };
}

export interface AmortizationRow {
  installmentNo: number;
  dueDate: string;
  emi: number;
  principal: number;
  interest: number;
  closingBalance: number;
  isElapsedSinceStatement: boolean;
}

export interface LoanComputedAnalytics {
  /** Statement snapshot values */
  statementPrincipal: number;
  /** Effective monthly EMI (user-entered or auto-calculated) */
  effectiveEmi: number;
  /** Projected standing as of today (accounting for EMIs elapsed since statementAsOfDate) */
  livePrincipal: number;
  livePrincipalClosed: number;
  liveEmisPaid: number;
  liveEmisRemaining: number;
  closedPct: number;
  futureInterestRemaining: number;
  totalRemainingPayable: number;
  closingDateLabel: string;
  schedule: AmortizationRow[];
  /** Prepayment impact (if extraLumpSum or extraMonthly > 0) */
  prepayMonthsSaved: number;
  prepayInterestSaved: number;
  prepayNewClosingLabel: string;
}

/** Standard reducing-balance monthly EMI formula */
export function calculateStandardEmi(
  principal: number,
  annualRatePct: number,
  tenureMonths: number
): number {
  if (principal <= 0 || tenureMonths <= 0) return 0;
  const r = annualRatePct / 1200;
  if (r <= 0) return Math.round((principal / tenureMonths) * 100) / 100;
  const pow = Math.pow(1 + r, tenureMonths);
  return Math.round(((principal * r * pow) / (pow - 1)) * 100) / 100;
}

/**
 * Auto-calculates Pending Principal, Closed Principal, Interest Paid so far,
 * Remaining EMIs, and Monthly EMI from whatever loan parameters are provided.
 */
export function autoCalculateLoanStanding(params: {
  originalAmount?: number;
  interestRate?: number;
  totalTenureMonths?: number;
  installmentsPaid?: number;
  monthlyEmi?: number;
}): {
  monthlyEmi: number;
  outstandingPrincipal: number;
  principalPaid: number;
  interestPaid: number;
  installmentsRemaining: number;
} {
  const original = Math.max(0, params.originalAmount || 0);
  const rate = Math.max(0, params.interestRate || 0);
  const tenure = Math.max(0, Math.round(params.totalTenureMonths || 0));
  const paid = Math.max(0, Math.round(params.installmentsPaid || 0));
  const r = rate / 1200;

  let emi = Math.max(0, params.monthlyEmi || 0);
  if (emi <= 0 && original > 0 && tenure > 0) {
    emi = calculateStandardEmi(original, rate, tenure);
  }

  let bal = original;
  let totalInterestPaid = 0;

  if (original > 0 && paid > 0 && emi > 0) {
    for (let i = 0; i < paid && bal > 0.01; i++) {
      const interest = Math.round(bal * r * 100) / 100;
      if (emi <= interest && r > 0) break;
      const principal = Math.min(bal, Math.round((emi - interest) * 100) / 100);
      bal = Math.max(0, Math.round((bal - principal) * 100) / 100);
      totalInterestPaid = Math.round((totalInterestPaid + interest) * 100) / 100;
    }
  } else if (original > 0 && paid > 0 && tenure > 0) {
    // Fallback linear estimate if no EMI/rate could be derived
    bal = Math.max(0, Math.round(original * (1 - Math.min(1, paid / tenure)) * 100) / 100);
  }

  const principalPaid = Math.max(0, Math.round((original - bal) * 100) / 100);
  const installmentsRemaining = tenure > 0 ? Math.max(0, tenure - paid) : 0;

  return {
    monthlyEmi: Math.round(emi * 100) / 100,
    outstandingPrincipal: bal,
    principalPaid,
    interestPaid: totalInterestPaid,
    installmentsRemaining,
  };
}

function addMonths(baseDate: Date, months: number): Date {
  const d = new Date(baseDate.getTime());
  d.setMonth(d.getMonth() + months);
  return d;
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function computeLoanAnalytics(
  loan: LiabilityItem,
  extraLumpSum = 0,
  extraMonthly = 0
): LoanComputedAnalytics {
  const r = (loan.interestRate || 0) / 1200;
  const basePaidEmis = loan.installmentsPaid || 0;
  const totalTenure = loan.totalTenureMonths || 0;
  const remainingTenure =
    loan.installmentsRemaining ?? (totalTenure > 0 ? Math.max(0, totalTenure - basePaidEmis) : 0);

  // Auto-derive statementPrincipal if outstandingPrincipal wasn't explicitly set
  let statementPrincipal = Math.max(0, loan.outstandingPrincipal || 0);
  let derivedEmi = Math.max(0, loan.monthlyEmi || 0);

  if (statementPrincipal <= 0 && (loan.originalAmount || 0) > 0) {
    const auto = autoCalculateLoanStanding({
      originalAmount: loan.originalAmount,
      interestRate: loan.interestRate,
      totalTenureMonths: totalTenure,
      installmentsPaid: basePaidEmis,
      monthlyEmi: derivedEmi,
    });
    statementPrincipal = auto.outstandingPrincipal;
    if (derivedEmi <= 0) derivedEmi = auto.monthlyEmi;
  }

  // Auto-derive EMI if missing so schedule ALWAYS builds from whatever info we have
  if (derivedEmi <= 0 && statementPrincipal > 0) {
    if (remainingTenure > 0) {
      derivedEmi = calculateStandardEmi(statementPrincipal, loan.interestRate || 0, remainingTenure);
    } else if ((loan.originalAmount || 0) > 0 && totalTenure > 0) {
      derivedEmi = calculateStandardEmi(loan.originalAmount || 0, loan.interestRate || 0, totalTenure);
    }
  }

  const emi = derivedEmi;
  const original = loan.originalAmount || statementPrincipal + (loan.principalPaid || 0);

  const firstFutureDate = loan.nextDueDate
    ? new Date(`${loan.nextDueDate}T00:00:00`)
    : addMonths(new Date(), 1);
  const today = new Date();

  // Baseline amortization from statementPrincipal
  const schedule: AmortizationRow[] = [];
  let bal = statementPrincipal;
  let step = 0;
  const maxSteps = Math.min(360, (remainingTenure || 120) + 12);

  while (bal > 0.5 && emi > 0 && step < maxSteps) {
    const interest = Math.round(bal * r * 100) / 100;
    if (emi <= interest && r > 0) break; // guard against non-amortizing EMI
    const principal = Math.min(bal, Math.round((emi - interest) * 100) / 100);
    const actualEmi = Math.round((principal + interest) * 100) / 100;
    bal = Math.max(0, Math.round((bal - principal) * 100) / 100);
    const due = addMonths(firstFutureDate, step);
    schedule.push({
      installmentNo: basePaidEmis + step + 1,
      dueDate: formatShortDate(due),
      emi: actualEmi,
      principal,
      interest,
      closingBalance: bal,
      isElapsedSinceStatement: due.getTime() <= today.getTime(),
    });
    step++;
  }

  const elapsedRows = schedule.filter((row) => row.isElapsedSinceStatement);
  const remainingRows = schedule.filter((row) => !row.isElapsedSinceStatement);

  const livePrincipal =
    elapsedRows.length > 0
      ? elapsedRows[elapsedRows.length - 1].closingBalance
      : statementPrincipal;

  const liveEmisPaid = basePaidEmis + elapsedRows.length;
  const liveEmisRemaining = remainingRows.length;
  const livePrincipalClosed = Math.max(0, Math.round((original - livePrincipal) * 100) / 100);
  const closedPct = original > 0 ? Math.min(100, (livePrincipalClosed / original) * 100) : 0;

  const futureInterestRemaining = Math.round(
    remainingRows.reduce((s, row) => s + row.interest, 0) * 100
  ) / 100;
  const totalRemainingPayable = Math.round(
    remainingRows.reduce((s, row) => s + row.emi, 0) * 100
  ) / 100;

  const closingDateLabel =
    loan.maturityDate && remainingRows.length === (loan.installmentsRemaining || 0)
      ? formatShortDate(new Date(`${loan.maturityDate}T00:00:00`))
      : remainingRows.length > 0
      ? remainingRows[remainingRows.length - 1].dueDate
      : 'Closed!';

  // Prepayment simulation starting from livePrincipal
  let prepayMonthsSaved = 0;
  let prepayInterestSaved = 0;
  let prepayNewClosingLabel = closingDateLabel;

  if ((extraLumpSum > 0 || extraMonthly > 0) && livePrincipal > 0 && emi > 0) {
    let pBal = Math.max(0, livePrincipal - extraLumpSum);
    let pSteps = 0;
    let pInterest = 0;
    const pEmi = emi + extraMonthly;
    const startRemainingDate =
      remainingRows.length > 0 ? addMonths(firstFutureDate, elapsedRows.length) : addMonths(today, 1);

    while (pBal > 0.5 && pSteps < 360) {
      const interest = Math.round(pBal * r * 100) / 100;
      if (pEmi <= interest && r > 0) break;
      const principal = Math.min(pBal, Math.round((pEmi - interest) * 100) / 100);
      pBal = Math.max(0, Math.round((pBal - principal) * 100) / 100);
      pInterest += interest;
      pSteps++;
    }

    prepayMonthsSaved = Math.max(0, liveEmisRemaining - pSteps);
    prepayInterestSaved = Math.max(0, Math.round((futureInterestRemaining - pInterest) * 100) / 100);
    prepayNewClosingLabel =
      pSteps === 0
        ? 'Closed Immediately!'
        : formatShortDate(addMonths(startRemainingDate, pSteps - 1));
  }

  return {
    statementPrincipal,
    effectiveEmi: emi,
    livePrincipal,
    livePrincipalClosed,
    liveEmisPaid,
    liveEmisRemaining,
    closedPct,
    futureInterestRemaining,
    totalRemainingPayable,
    closingDateLabel,
    schedule,
    prepayMonthsSaved,
    prepayInterestSaved,
    prepayNewClosingLabel,
  };
}
