/**
 * 100% Local "Orbit Monthly Receipt / Roast" 9:16 Story Card Generator.
 * Summarizes EVERYTHING across Orbit Hub:
 * - Income, Expense, Savings Rate, Cash vs Card split, Credit Card utilization, EMIs & Fixed burn
 * - Complete 100% Spend Mix (top 5 categories + "Other (N)" rollup — never drops categories!)
 * - Habits, Running km, Tasks completed/open, Pantry, Subscriptions, Home Staff & Next Trip
 * Privacy-first: exact currency amounts stay HIDDEN by default (percentages & counts only).
 */

import { formatMoney } from './currency';
import { computeCreditCardStats, summarizeCreditCards } from '../micro-apps/finance/creditCardEngine';
import { computeLoanAnalytics } from '../micro-apps/finance/loanEngine';
import { computeAccountBalances, isCreditCardName, buildCreditCardNameSet } from '../micro-apps/finance/store';
import type { FinanceDatabase, SubscriptionItem } from '../micro-apps/finance/types';
import type { HabitsDatabase } from '../micro-apps/habits/types';
import type { TasksDatabase } from '../micro-apps/tasks/types';
import type { TravelDatabase } from '../micro-apps/travel/types';

export interface ReceiptCategoryShare {
  category: string;
  pct: number;
  amount: number;
}

export interface MonthlyReceiptData {
  profileFirstName: string;
  monthLabel: string;
  monthKey: string;
  currency: string;
  txCount: number;
  totalIncome: number;
  totalSpent: number;
  netSaved: number;
  savingsRatePct: number;
  cardSpendAmount: number;
  cardSpendPct: number;
  cardDuesTotal: number;
  creditLimitTotal: number;
  creditUtilPct: number;
  activeCardsCount: number;
  monthlyEmiTotal: number;
  totalLoanDebt: number;
  activeLoansCount: number;
  subsMonthlyBurn: number;
  activeSubsCount: number;
  staffMonthlyPayroll: number;
  activeStaffCount: number;
  fixedMonthlyTotal: number;
  topCategories: ReceiptCategoryShare[];
  habitsDonePct: number;
  habitsCount: number;
  runKm: number;
  tasksDoneCount: number;
  openTasks: number;
  pantryNeedBuy: number;
  pantryInStock: number;
  nextTripDest?: string;
  roastLine: string;
  cleanLine: string;
}

function monthlySubAmount(s: SubscriptionItem): number {
  const amt = Number(s.amount) || 0;
  if (s.billingCycle === 'quarterly') return amt / 3;
  if (s.billingCycle === 'half-yearly') return amt / 6;
  if (s.billingCycle === 'yearly') return amt / 12;
  return amt;
}

export function listReceiptMonths(fin: FinanceDatabase | null, now = new Date()): string[] {
  const currKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const set = new Set<string>([currKey]);
  for (const t of fin?.transactions || []) {
    if (t.deletedAt || !t.timestamp || t.timestamp.length < 7) continue;
    set.add(t.timestamp.slice(0, 7));
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a)).slice(0, 24);
}

export function buildRoastLine(d: Omit<MonthlyReceiptData, 'roastLine' | 'cleanLine'>): string {
  const top = d.topCategories[0];
  if (d.creditUtilPct >= 70) {
    return `Credit cards at ${d.creditUtilPct}% limit! Bank apps definitely sweating harder than your gym shoes.`;
  }
  if (top && /food|snack|dining/i.test(top.category) && top.pct >= 30) {
    return `${top.pct}% went to ${top.category}. Diet plans officially postponed till next Monday.`;
  }
  if (d.totalIncome > 0 && d.savingsRatePct < 0) {
    return `Outspent income this month — credit limit is not a bonus salary, boss.`;
  }
  if (d.totalIncome > 0 && d.savingsRatePct >= 40) {
    return `${d.savingsRatePct}% savings rate! Quietly compounding while paying ₹0 to finance apps.`;
  }
  if (d.pantryNeedBuy >= 8) {
    return `${d.pantryNeedBuy} items stuck on "Need to Buy" — kadugu & oil definitely missing again.`;
  }
  if (d.habitsCount > 0 && d.habitsDonePct < 35) {
    return `Habits at ${d.habitsDonePct}%. Motivation left the group chat, try restarting tomorrow.`;
  }
  if (d.habitsCount > 0 && d.habitsDonePct >= 75) {
    return `${d.habitsDonePct}% habits crushed! Main character energy unlocked — zero SaaS tax paid.`;
  }
  if (d.runKm >= 20) {
    return `${d.runKm.toFixed(1)} km logged this month. Shoes working harder than half the office.`;
  }
  if (d.txCount === 0) {
    return 'Zero expenses logged yet — either peak discipline or receipts hiding in your pocket.';
  }
  return `Tracked ${d.txCount} entries across ${d.topCategories.length} categories with ${d.currency === 'INR' ? '₹0' : '$0'} app tax.`;
}

export function buildCleanLine(d: Omit<MonthlyReceiptData, 'roastLine' | 'cleanLine'>): string {
  const parts: string[] = [];
  if (d.totalIncome > 0) parts.push(`${d.savingsRatePct}% saved`);
  if (d.topCategories[0]) parts.push(`Top: ${d.topCategories[0].category} (${d.topCategories[0].pct}%)`);
  if (d.habitsCount > 0) parts.push(`Habits ${d.habitsDonePct}%`);
  if (d.runKm > 0) parts.push(`${d.runKm.toFixed(1)} km run`);
  if (d.nextTripDest) parts.push(`Next: ${d.nextTripDest}`);
  if (parts.length > 0) return `${parts.join(' · ')} — 100% local & private.`;
  return 'All finances, cards, EMIs, habits, pantry & trips tracked free on one private device.';
}

export function buildMonthlyReceiptData(params: {
  profileName: string;
  currency: string;
  fin: FinanceDatabase | null;
  habits: HabitsDatabase | null;
  tasks: TasksDatabase | null;
  travel: TravelDatabase | null;
  monthKey?: string;
  now?: Date;
}): MonthlyReceiptData {
  const now = params.now || new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthKey = params.monthKey && /^\d{4}-\d{2}$/.test(params.monthKey)
    ? params.monthKey
    : currentMonthKey;
  const [yy, mm] = monthKey.split('-').map(Number);
  const labelDate = new Date(yy, (mm || 1) - 1, 1);
  const monthLabel = labelDate
    .toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    .toUpperCase();
  const profileFirstName = (params.profileName || 'Orbit User').trim().split(' ')[0];

  const activeTxns = (params.fin?.transactions || []).filter((t) => !t.deletedAt);
  const monthTxns = activeTxns.filter((t) => (t.timestamp || '').startsWith(monthKey));
  const monthExpenses = monthTxns.filter((t) => t.type === 'expense');
  const monthIncomes = monthTxns.filter((t) => t.type === 'income');

  const totalSpent = Math.round(monthExpenses.reduce((acc, t) => acc + Math.abs(t.amount || 0), 0) * 100) / 100;
  const totalIncome = Math.round(monthIncomes.reduce((acc, t) => acc + Math.abs(t.amount || 0), 0) * 100) / 100;
  const netSaved = Math.round((totalIncome - totalSpent) * 100) / 100;
  const savingsRatePct = totalIncome > 0 ? Math.round((netSaved / totalIncome) * 100) : 0;

  const computedAccounts = params.fin ? computeAccountBalances(params.fin) : [];
  const ccNames = buildCreditCardNameSet(computedAccounts);
  const cardSpendAmount = Math.round(
    monthExpenses
      .filter((t) => isCreditCardName(t.account, ccNames))
      .reduce((acc, t) => acc + Math.abs(t.amount || 0), 0) * 100
  ) / 100;
  const cardSpendPct = totalSpent > 0 ? Math.round((cardSpendAmount / totalSpent) * 100) : 0;

  const ccSummary = summarizeCreditCards(computedAccounts);
  const activeCardsCount = ccSummary.cards.length;
  const cardDuesTotal = ccSummary.totalUsed;
  const creditLimitTotal = ccSummary.totalLimit;
  const creditUtilPct = creditLimitTotal > 0
    ? ccSummary.overallUtilizationPct
    : ccSummary.cards.reduce((m, c) => Math.max(m, computeCreditCardStats(c).utilizationPct), 0);

  // Full Spend Mix: top 5 categories + rolled-up "Other (N)" so total always represents 100%
  const catTotals = new Map<string, number>();
  for (const t of monthExpenses) {
    const key = (t.category || 'Others').trim();
    catTotals.set(key, (catTotals.get(key) || 0) + Math.abs(t.amount || 0));
  }
  const sortedCats = Array.from(catTotals.entries()).sort((a, b) => b[1] - a[1]);
  const topSlice = sortedCats.slice(0, 5);
  const restSlice = sortedCats.slice(5);
  const topCategories: ReceiptCategoryShare[] = topSlice.map(([category, amount]) => ({
    category,
    amount,
    pct: totalSpent > 0 ? Math.max(1, Math.round((amount / totalSpent) * 100)) : 0,
  }));
  if (restSlice.length > 0) {
    const restAmt = restSlice.reduce((s, [, amt]) => s + amt, 0);
    topCategories.push({
      category: `Other (${restSlice.length} more)`,
      amount: restAmt,
      pct: totalSpent > 0 ? Math.max(1, Math.round((restAmt / totalSpent) * 100)) : 0,
    });
  }

  // Liabilities / EMIs
  const liabilities = params.fin?.wealthProfile?.liabilities || [];
  let monthlyEmiTotal = 0;
  let totalLoanDebt = 0;
  for (const l of liabilities) {
    const a = computeLoanAnalytics(l);
    if (a.livePrincipal > 0) {
      monthlyEmiTotal += a.effectiveEmi;
      totalLoanDebt += a.livePrincipal;
    }
  }
  monthlyEmiTotal = Math.round(monthlyEmiTotal);
  totalLoanDebt = Math.round(totalLoanDebt);

  // Subscriptions & Home Staff monthly burn
  const activeSubs = (params.fin?.subscriptions || []).filter((s) => s.status === 'active');
  const subsMonthlyBurn = Math.round(activeSubs.reduce((s, i) => s + monthlySubAmount(i), 0));
  const activeStaff = (params.fin?.homeStaff || []).filter((s) => s.active);
  const staffMonthlyPayroll = Math.round(activeStaff.reduce((s, i) => s + (Number(i.monthlySalary) || 0), 0));
  const fixedMonthlyTotal = monthlyEmiTotal + subsMonthlyBurn + staffMonthlyPayroll;

  // Habits & Fitness
  const isCurrentMonth = monthKey === currentMonthKey;
  const daysInMonth = new Date(yy, mm || 1, 0).getDate();
  const daysElapsed = isCurrentMonth ? Math.max(1, now.getDate()) : daysInMonth;
  const allHabits = params.habits?.habits || [];
  const totalTargetChecks = allHabits.length * daysElapsed;
  const doneChecks = allHabits.reduce(
    (acc, h) => acc + (h.completedDates || []).filter((dt) => dt.startsWith(monthKey)).length,
    0
  );
  const habitsDonePct =
    totalTargetChecks > 0 ? Math.min(100, Math.round((doneChecks / totalTargetChecks) * 100)) : 0;

  const runKm = (params.habits?.runs || [])
    .filter((r) => (r.date || '').startsWith(monthKey))
    .reduce((acc, r) => acc + (Number(r.distanceKm) || 0), 0);

  // Tasks & Pantry
  const allTasks = (params.tasks?.tasks || []).filter((t) => !t.deletedAt);
  const tasksDoneCount = allTasks.filter(
    (t) => t.status === 'done' && ((t.completedAt || t.updatedAt || '').startsWith(monthKey) || !t.completedAt)
  ).length;
  const openTasks = allTasks.filter((t) => t.status !== 'done').length;

  const groceries = params.tasks?.groceryItems || [];
  const pantryNeedBuy = groceries.filter((g) => g.stockStatus === 'out_of_stock').length;
  const pantryInStock = groceries.filter((g) => g.stockStatus === 'in_pantry').length;

  const todayIso = `${currentMonthKey}-${String(now.getDate()).padStart(2, '0')}`;
  const nextTrip = (params.travel?.trips || [])
    .filter((tr) => tr.status !== 'inactive' && tr.status !== 'completed' && tr.startDate >= todayIso)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];

  const base = {
    profileFirstName,
    monthLabel,
    monthKey,
    currency: params.currency || 'INR',
    txCount: monthTxns.length,
    totalIncome,
    totalSpent,
    netSaved,
    savingsRatePct,
    cardSpendAmount,
    cardSpendPct,
    cardDuesTotal,
    creditLimitTotal,
    creditUtilPct,
    activeCardsCount,
    monthlyEmiTotal,
    totalLoanDebt,
    activeLoansCount: liabilities.filter((l) => computeLoanAnalytics(l).livePrincipal > 0).length,
    subsMonthlyBurn,
    activeSubsCount: activeSubs.length,
    staffMonthlyPayroll,
    activeStaffCount: activeStaff.length,
    fixedMonthlyTotal,
    topCategories,
    habitsDonePct,
    habitsCount: allHabits.length,
    runKm,
    tasksDoneCount,
    openTasks,
    pantryNeedBuy,
    pantryInStock,
    nextTripDest: nextTrip?.destination,
  };

  return {
    ...base,
    roastLine: buildRoastLine(base),
    cleanLine: buildCleanLine(base),
  };
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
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
  return lines;
}

/**
 * Draws a crisp 1080×1920 (9:16 Instagram Story / WhatsApp Status) full-life receipt poster.
 */
export function renderReceiptCanvas(
  canvas: HTMLCanvasElement,
  data: MonthlyReceiptData,
  opts: { roastMode: boolean; showAmounts: boolean }
): void {
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const fmt = (amt: number) => formatMoney(amt, data.currency, { decimals: 0, compact: true });
  const barColors = ['#10B981', '#06B6D4', '#6366F1', '#F59E0B', '#EC4899', '#64748B'];

  // Backdrop gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#060A12');
  bg.addColorStop(0.5, '#0B1220');
  bg.addColorStop(1, '#071B1E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow1 = ctx.createRadialGradient(220, 290, 40, 220, 290, 480);
  glow1.addColorStop(0, 'rgba(16, 185, 129, 0.22)');
  glow1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(880, 1560, 40, 880, 1560, 500);
  glow2.addColorStop(0, 'rgba(34, 211, 238, 0.20)');
  glow2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Thermal receipt card body
  const cardX = 76;
  const cardY = 120;
  const cardW = W - 152;
  const cardH = H - 240;
  ctx.fillStyle = '#0F1522';
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 40);
  ctx.fill();
  ctx.stroke();

  let y = cardY + 78;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.fillText('● ORBIT HUB · FULL MONTHLY RECEIPT', W / 2, y);

  y += 66;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 58px system-ui, -apple-system, sans-serif';
  ctx.fillText(data.profileFirstName.toUpperCase(), W / 2, y);

  y += 40;
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 24px "JetBrains Mono", monospace';
  ctx.fillText(`${data.monthLabel} · ${opts.roastMode ? 'ROAST EDITION' : 'CLEAN EDITION'}`, W / 2, y);

  // Money Snapshot 2×2 grid
  y += 44;
  const gap = 18;
  const tileW = (cardW - 116 - gap) / 2;
  const tileH = 104;
  const tiles: Array<[string, string, string, string]> = [
    [
      'CASH FLOW',
      opts.showAmounts ? `${fmt(data.totalIncome)} IN` : `${data.txCount} ENTRIES`,
      opts.showAmounts ? `${fmt(data.totalSpent)} SPENT` : 'Income & Spend Logged',
      '#34D399',
    ],
    [
      'SAVINGS RATE',
      data.totalIncome > 0 ? `${data.savingsRatePct}%` : '—',
      opts.showAmounts ? `Net ${fmt(data.netSaved)}` : data.savingsRatePct >= 20 ? 'On track' : 'Tight month',
      data.savingsRatePct >= 0 ? '#38BDF8' : '#FB7185',
    ],
    [
      'CREDIT CARDS',
      data.activeCardsCount > 0 ? `${data.creditUtilPct}% USED` : 'NONE',
      opts.showAmounts && data.activeCardsCount > 0
        ? `Due ${fmt(data.cardDuesTotal)}`
        : data.activeCardsCount > 0
        ? `${data.activeCardsCount} active card(s)`
        : 'Add cards anytime',
      data.creditUtilPct > 70 ? '#FB7185' : '#67E8F9',
    ],
    [
      'EMIs & FIXED / MO',
      opts.showAmounts
        ? fmt(data.fixedMonthlyTotal)
        : `${data.activeLoansCount} EMI · ${data.activeSubsCount} SUB`,
      data.activeLoansCount > 0
        ? opts.showAmounts
          ? `Loan bal ${fmt(data.totalLoanDebt)}`
          : `${data.activeStaffCount} staff tracked`
        : `${data.activeStaffCount} staff tracked`,
      '#FBBF24',
    ],
  ];

  tiles.forEach(([label, primary, sub, color], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const tx = cardX + 58 + col * (tileW + gap);
    const ty = y + row * (tileH + gap);
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(tx, ty, tileW, tileH, 20);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 19px "JetBrains Mono", monospace';
    ctx.fillText(label, tx + 22, ty + 32);

    ctx.fillStyle = color;
    ctx.font = '800 30px "JetBrains Mono", monospace';
    ctx.fillText(primary, tx + 22, ty + 68);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(sub.slice(0, 28), tx + 22, ty + 92);
  });

  y += tileH * 2 + gap + 50;

  // Complete Spend Mix (always 100%)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#67E8F9';
  ctx.font = 'bold 23px "JetBrains Mono", monospace';
  ctx.fillText('COMPLETE SPEND MIX (100%)', cardX + 58, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(opts.showAmounts ? 'AMOUNT / %' : 'SHARE %', cardX + cardW - 58, y);

  y += 18;
  const rows =
    data.topCategories.length > 0
      ? data.topCategories
      : [{ category: 'No expenses logged yet', pct: 0, amount: 0 }];

  const barW = cardW - 116;
  rows.slice(0, 6).forEach((row, idx) => {
    y += 56;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(row.category.slice(0, 24), cardX + 58, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = barColors[idx % barColors.length];
    ctx.font = 'bold 28px "JetBrains Mono", monospace';
    ctx.fillText(
      opts.showAmounts ? `${fmt(row.amount)} (${row.pct}%)` : `${row.pct}%`,
      cardX + cardW - 58,
      y
    );

    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.roundRect(cardX + 58, y + 12, barW, 10, 5);
    ctx.fill();
    if (row.pct > 0) {
      ctx.fillStyle = barColors[idx % barColors.length];
      ctx.beginPath();
      ctx.roundRect(cardX + 58, y + 12, Math.max(14, (barW * Math.min(100, row.pct)) / 100), 10, 5);
      ctx.fill();
    }
  });

  // Cash/Bank vs Credit Card split bar
  if (data.totalSpent > 0) {
    y += 54;
    const bankPct = Math.max(0, 100 - data.cardSpendPct);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 19px "JetBrains Mono", monospace';
    ctx.fillText(`BANK / UPI ${bankPct}%`, cardX + 58, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#67E8F9';
    ctx.fillText(`CREDIT CARD ${data.cardSpendPct}%`, cardX + cardW - 58, y);

    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.roundRect(cardX + 58, y + 10, barW, 12, 6);
    ctx.fill();
    if (data.cardSpendPct > 0) {
      const cw = Math.max(10, (barW * data.cardSpendPct) / 100);
      ctx.fillStyle = '#06B6D4';
      ctx.beginPath();
      ctx.roundRect(cardX + 58 + (barW - cw), y + 10, cw, 12, 6);
      ctx.fill();
    }
  }

  // Whole-Life & Ops 2×3 mini strip
  y += 66;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#A5B4FC';
  ctx.font = 'bold 22px "JetBrains Mono", monospace';
  ctx.fillText('LIFE, HABITS & HOUSEHOLD', cardX + 58, y);

  y += 22;
  const miniGap = 14;
  const miniW = (cardW - 116 - miniGap * 2) / 3;
  const miniH = 88;
  const minis: Array<[string, string, string]> = [
    ['HABITS', data.habitsCount > 0 ? `${data.habitsDonePct}%` : '—', '#FBBF24'],
    ['RUN LOG', data.runKm > 0 ? `${data.runKm.toFixed(1)} km` : '—', '#38BDF8'],
    ['TASKS', `${data.tasksDoneCount} done · ${data.openTasks} open`, '#34D399'],
    ['PANTRY', `${data.pantryNeedBuy} buy · ${data.pantryInStock} ok`, '#FB7185'],
    ['SUBS/STAFF', `${data.activeSubsCount} / ${data.activeStaffCount}`, '#C084FC'],
    ['NEXT TRIP', data.nextTripDest ? data.nextTripDest.slice(0, 12) : 'None yet', '#67E8F9'],
  ];

  minis.forEach(([lbl, val, col], i) => {
    const colIdx = i % 3;
    const rowIdx = Math.floor(i / 3);
    const mx = cardX + 58 + colIdx * (miniW + miniGap);
    const my = y + rowIdx * (miniH + miniGap);
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.beginPath();
    ctx.roundRect(mx, my, miniW, miniH, 16);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 17px "JetBrains Mono", monospace';
    ctx.fillText(lbl, mx + miniW / 2, my + 30);
    ctx.fillStyle = col;
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillText(val, mx + miniW / 2, my + 64);
  });

  // Verdict / Roast Box
  y += miniH * 2 + miniGap + 40;
  const verdict = opts.roastMode ? data.roastLine : data.cleanLine;
  ctx.fillStyle = opts.roastMode ? 'rgba(244, 63, 94, 0.12)' : 'rgba(34, 211, 238, 0.10)';
  ctx.strokeStyle = opts.roastMode ? 'rgba(251, 113, 133, 0.4)' : 'rgba(34, 211, 238, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cardX + 58, y, cardW - 116, 152, 24);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = opts.roastMode ? '#FDA4AF' : '#67E8F9';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(opts.roastMode ? 'ORBIS VERDICT' : 'MONTH HIGHLIGHT', W / 2, y + 40);

  ctx.fillStyle = '#F1F5F9';
  ctx.font = '700 27px system-ui, -apple-system, sans-serif';
  const vLines = wrapLines(ctx, verdict, cardW - 170).slice(0, 3);
  vLines.forEach((ln, i) => {
    ctx.fillText(ln, W / 2, y + 84 + i * 34);
  });

  // Barcode + Brand Footer
  const bcY = cardY + cardH - 135;
  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  const seed = data.monthKey.length + data.txCount + data.habitsDonePct;
  let bx = W / 2 - 210;
  for (let i = 0; i < 46; i++) {
    const bw = ((i * 7 + seed * 3) % 4) + 2;
    if (i % 2 === 0 || i % 5 === 0) ctx.fillRect(bx, bcY, bw, 52);
    bx += bw + 5;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 22px "JetBrains Mono", monospace';
  ctx.fillText('SAAS TAX PAID: ₹0 · LOCAL-FIRST · ZERO-KNOWLEDGE', W / 2, bcY + 86);
  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 25px "JetBrains Mono", monospace';
  ctx.fillText('orbit-hub-66a1c.web.app', W / 2, bcY + 118);
}
