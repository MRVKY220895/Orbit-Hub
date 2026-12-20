/**
 * 100% Local "Orbit Monthly Receipt / Roast" 9:16 Story Card Generator.
 * Privacy-first: exact currency amounts stay HIDDEN by default (percentages & personality tags only).
 * Nothing ever leaves the user's device — renders straight to an HTML5 Canvas PNG.
 */

import { formatMoney } from './currency';
import type { FinanceDatabase } from '../micro-apps/finance/types';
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
  totalSpent: number;
  topCategories: ReceiptCategoryShare[];
  habitsDonePct: number;
  habitsCount: number;
  runKm: number;
  pantryNeedBuy: number;
  openTasks: number;
  nextTripDest?: string;
  roastLine: string;
  cleanLine: string;
}

export function buildRoastLine(d: Omit<MonthlyReceiptData, 'roastLine' | 'cleanLine'>): string {
  const top = d.topCategories[0];
  if (top && /food|snack|dining/i.test(top.category) && top.pct >= 30) {
    return `${top.pct}% went to ${top.category}. Diet plans officially postponed till next Monday.`;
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
  return `Logged ${d.txCount} entries with ₹0 paid to subscription trackers. Smart flex.`;
}

export function buildCleanLine(d: Omit<MonthlyReceiptData, 'roastLine' | 'cleanLine'>): string {
  const top = d.topCategories[0];
  if (top) {
    return `Top focus: ${top.category} (${top.pct}%) · Zero-knowledge, local-first tracking.`;
  }
  if (d.nextTripDest) {
    return `Counting down to ${d.nextTripDest} · Everything organized offline & private.`;
  }
  return 'All finances, habits, pantry & trips tracked free on one private device.';
}

export function buildMonthlyReceiptData(params: {
  profileName: string;
  currency: string;
  fin: FinanceDatabase | null;
  habits: HabitsDatabase | null;
  tasks: TasksDatabase | null;
  travel: TravelDatabase | null;
  now?: Date;
}): MonthlyReceiptData {
  const now = params.now || new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthLabel = now
    .toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    .toUpperCase();
  const profileFirstName = (params.profileName || 'Orbit User').trim().split(' ')[0];

  const monthExpenses = (params.fin?.transactions || []).filter(
    (t) => !t.deletedAt && t.type === 'expense' && (t.timestamp || '').startsWith(monthKey)
  );
  const totalSpent = monthExpenses.reduce((acc, t) => acc + Math.abs(t.amount || 0), 0);
  const catTotals = new Map<string, number>();
  for (const t of monthExpenses) {
    const key = (t.category || 'Others').trim();
    catTotals.set(key, (catTotals.get(key) || 0) + Math.abs(t.amount || 0));
  }
  const topCategories: ReceiptCategoryShare[] = Array.from(catTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([category, amount]) => ({
      category,
      amount,
      pct: totalSpent > 0 ? Math.max(1, Math.round((amount / totalSpent) * 100)) : 0,
    }));

  const daysElapsed = Math.max(1, now.getDate());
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

  const pantryNeedBuy = (params.tasks?.groceryItems || []).filter(
    (g) => g.stockStatus === 'out_of_stock'
  ).length;
  const openTasks = (params.tasks?.tasks || []).filter(
    (t) => !t.deletedAt && t.status !== 'done'
  ).length;

  const todayIso = `${monthKey}-${String(now.getDate()).padStart(2, '0')}`;
  const nextTrip = (params.travel?.trips || [])
    .filter((tr) => tr.status !== 'inactive' && tr.status !== 'completed' && tr.startDate >= todayIso)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];

  const base = {
    profileFirstName,
    monthLabel,
    monthKey,
    currency: params.currency || 'INR',
    txCount: monthExpenses.length,
    totalSpent,
    topCategories,
    habitsDonePct,
    habitsCount: allHabits.length,
    runKm,
    pantryNeedBuy,
    openTasks,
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
 * Draws a crisp 1080×1920 (9:16 Instagram Story / WhatsApp Status) thermal-receipt poster.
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

  // Backdrop gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#060A12');
  bg.addColorStop(0.5, '#0B1220');
  bg.addColorStop(1, '#071B1E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient glow blobs
  const glow1 = ctx.createRadialGradient(220, 320, 40, 220, 320, 460);
  glow1.addColorStop(0, 'rgba(16, 185, 129, 0.22)');
  glow1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(880, 1520, 40, 880, 1520, 500);
  glow2.addColorStop(0, 'rgba(34, 211, 238, 0.20)');
  glow2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Thermal receipt card body
  const cardX = 90;
  const cardY = 170;
  const cardW = W - 180;
  const cardH = H - 340;
  ctx.fillStyle = '#0F1522';
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 42);
  ctx.fill();
  ctx.stroke();

  let y = cardY + 95;
  ctx.textAlign = 'center';

  // Brand tag
  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 30px "JetBrains Mono", monospace';
  ctx.fillText('● ORBIT HUB · MONTHLY RECEIPT', W / 2, y);

  y += 74;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 66px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${data.profileFirstName.toUpperCase()}`, W / 2, y);

  y += 46;
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 28px "JetBrains Mono", monospace';
  ctx.fillText(`${data.monthLabel} · ${opts.roastMode ? 'ROAST EDITION' : 'CLEAN EDITION'}`, W / 2, y);

  // Dashed divider
  y += 54;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(cardX + 64, y);
  ctx.lineTo(cardX + cardW - 64, y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Breakdown rows
  y += 70;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#67E8F9';
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.fillText('SPEND MIX', cardX + 68, y);
  ctx.textAlign = 'right';
  ctx.fillText(opts.showAmounts ? 'AMOUNT / %' : 'SHARE %', cardX + cardW - 68, y);

  y += 28;
  const rows =
    data.topCategories.length > 0
      ? data.topCategories
      : [{ category: 'No entries yet', pct: 0, amount: 0 }];

  for (const row of rows) {
    y += 66;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 34px system-ui, -apple-system, sans-serif';
    ctx.fillText(row.category.slice(0, 22), cardX + 68, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#34D399';
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
    const valText = opts.showAmounts
      ? `${formatMoney(row.amount, data.currency, { decimals: 0 })} (${row.pct}%)`
      : `${row.pct}%`;
    ctx.fillText(valText, cardX + cardW - 68, y);

    // Subtle bar
    const barW = cardW - 136;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.roundRect(cardX + 68, y + 14, barW, 12, 6);
    ctx.fill();
    if (row.pct > 0) {
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.roundRect(cardX + 68, y + 14, Math.max(16, (barW * row.pct) / 100), 12, 6);
      ctx.fill();
    }
  }

  // Highlighted totals
  y += 90;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(cardX + 64, y);
  ctx.lineTo(cardX + cardW - 64, y);
  ctx.stroke();
  ctx.setLineDash([]);

  const statPairs: Array<[string, string, string]> = [
    ['ENTRIES LOGGED', String(data.txCount), '#F8FAFC'],
    ['HABIT CONSISTENCY', data.habitsCount > 0 ? `${data.habitsDonePct}%` : '—', '#FBBF24'],
    ['RUNNING LOGGED', data.runKm > 0 ? `${data.runKm.toFixed(1)} km` : '—', '#38BDF8'],
    ['PANTRY TO BUY', `${data.pantryNeedBuy} items`, '#FB7185'],
    ['BUDGET APP TAX PAID', data.currency === 'INR' ? '₹0' : '$0', '#34D399'],
  ];
  if (opts.showAmounts && data.totalSpent > 0) {
    statPairs.unshift([
      'TOTAL SPENT',
      formatMoney(data.totalSpent, data.currency, { decimals: 0 }),
      '#FFFFFF',
    ]);
  }
  for (const [lbl, val, col] of statPairs) {
    y += 66;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 28px "JetBrains Mono", monospace';
    ctx.fillText(lbl, cardX + 68, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = col;
    ctx.font = '800 34px "JetBrains Mono", monospace';
    ctx.fillText(val, cardX + cardW - 68, y);
  }

  // Verdict / Roast Box
  y += 86;
  const verdict = opts.roastMode ? data.roastLine : data.cleanLine;
  ctx.fillStyle = opts.roastMode ? 'rgba(244, 63, 94, 0.12)' : 'rgba(34, 211, 238, 0.10)';
  ctx.strokeStyle = opts.roastMode ? 'rgba(251, 113, 133, 0.4)' : 'rgba(34, 211, 238, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cardX + 58, y, cardW - 116, 178, 26);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = opts.roastMode ? '#FDA4AF' : '#67E8F9';
  ctx.font = 'bold 22px "JetBrains Mono", monospace';
  ctx.fillText(opts.roastMode ? 'ORBIS VERDICT' : 'HIGHLIGHT', W / 2, y + 48);

  ctx.fillStyle = '#F1F5F9';
  ctx.font = '700 30px system-ui, -apple-system, sans-serif';
  const vLines = wrapLines(ctx, verdict, cardW - 180).slice(0, 3);
  vLines.forEach((ln, i) => {
    ctx.fillText(ln, W / 2, y + 98 + i * 38);
  });

  // Barcode + Brand Footer
  const bcY = cardY + cardH - 165;
  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  const seed = data.monthKey.length + data.txCount + data.habitsDonePct;
  let bx = W / 2 - 220;
  for (let i = 0; i < 48; i++) {
    const bw = ((i * 7 + seed * 3) % 4) + 2;
    if (i % 2 === 0 || i % 5 === 0) {
      ctx.fillRect(bx, bcY, bw, 64);
    }
    bx += bw + 5;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 24px "JetBrains Mono", monospace';
  ctx.fillText('LOCAL-FIRST · ZERO-KNOWLEDGE · FREE', W / 2, bcY + 102);
  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 28px "JetBrains Mono", monospace';
  ctx.fillText('orbit-hub-66a1c.web.app', W / 2, bcY + 140);
}
