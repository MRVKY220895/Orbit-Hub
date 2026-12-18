import { formatINR } from '../../store';
import type { SplitGroup } from '../../types';

export interface TransferSuggestion {
  from: string;
  to: string;
  amount: number;
}

/**
 * Compute per-member Paid, Share, Net Balance, and Minimum-Transfer Settlement Plan
 */
export function computeGroupBalances(group: SplitGroup) {
  const paid: Record<string, number> = {};
  const share: Record<string, number> = {};
  const net: Record<string, number> = {};

  for (const m of group.members) {
    paid[m] = 0;
    share[m] = 0;
    net[m] = 0;
  }

  let totalSpend = 0;
  for (const exp of group.expenses) {
    totalSpend += exp.amount;
    paid[exp.paidBy] = (paid[exp.paidBy] || 0) + exp.amount;
    net[exp.paidBy] = (net[exp.paidBy] || 0) + exp.amount;
    for (const [member, amt] of Object.entries(exp.shares)) {
      share[member] = (share[member] || 0) + amt;
      net[member] = (net[member] || 0) - amt;
    }
  }

  for (const s of group.settlements) {
    net[s.from] = (net[s.from] || 0) + s.amount;
    net[s.to] = (net[s.to] || 0) - s.amount;
  }

  // Greedy minimum transfers algorithm
  const debtors: Array<{ name: string; amt: number }> = [];
  const creditors: Array<{ name: string; amt: number }> = [];

  for (const [name, bal] of Object.entries(net)) {
    const rounded = Math.round(bal * 100) / 100;
    if (rounded < -0.5) debtors.push({ name, amt: -rounded });
    else if (rounded > 0.5) creditors.push({ name, amt: rounded });
  }

  debtors.sort((a, b) => b.amt - a.amt);
  creditors.sort((a, b) => b.amt - a.amt);

  const transfers: TransferSuggestion[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.round(Math.min(debtors[i].amt, creditors[j].amt) * 100) / 100;
    if (pay > 0.5) {
      transfers.push({ from: debtors[i].name, to: creditors[j].name, amount: pay });
    }
    debtors[i].amt = Math.round((debtors[i].amt - pay) * 100) / 100;
    creditors[j].amt = Math.round((creditors[j].amt - pay) * 100) / 100;
    if (debtors[i].amt <= 0.5) i++;
    if (creditors[j].amt <= 0.5) j++;
  }

  return {
    totalSpend: Math.round(totalSpend * 100) / 100,
    paid,
    share,
    net,
    transfers,
    myNet: Math.round((net[group.myName] || 0) * 100) / 100,
  };
}

/** Build a clean WhatsApp/Telegram-ready text snapshot */
export function buildTextSnapshot(group: SplitGroup): string {
  const b = computeGroupBalances(group);
  const lines: string[] = [];
  lines.push(`🧾 *${group.name}* (${group.tag})`);
  lines.push(`📅 ${group.date}  |  👥 ${group.members.join(', ')}`);
  lines.push(`💰 Total Spend: *${formatINR(b.totalSpend)}*`);
  lines.push('');
  lines.push('*Spends Breakdown:*');
  for (const e of group.expenses) {
    const splitParts = Object.entries(e.shares)
      .filter(([, v]) => v > 0)
      .map(([m, v]) => `${m}: ${formatINR(v)}`)
      .join(', ');
    lines.push(`• ${e.title} — ${formatINR(e.amount)} (Paid by ${e.paidBy})`);
    lines.push(`  ↳ Split: ${splitParts}`);
  }
  lines.push('');
  lines.push('*Per-Person Summary:*');
  for (const m of group.members) {
    const netVal = b.net[m] || 0;
    const status =
      netVal > 0.5
        ? `gets back ${formatINR(netVal)}`
        : netVal < -0.5
        ? `owes ${formatINR(-netVal)}`
        : 'settled ✓';
    lines.push(`• ${m}: Paid ${formatINR(b.paid[m] || 0)} | Share ${formatINR(b.share[m] || 0)} → ${status}`);
  }
  lines.push('');
  if (b.transfers.length === 0) {
    lines.push('✅ *All settled! No pending transfers.*');
  } else {
    lines.push('*Who Pays Whom:*');
    for (const t of b.transfers) {
      lines.push(`👉 ${t.from} pays *${t.to}*: *${formatINR(t.amount)}*`);
    }
  }
  if (group.upiId) {
    lines.push('');
    lines.push(`📲 UPI ID: ${group.upiId}`);
  }
  lines.push('— Generated via Orbit Hub');
  return lines.join('\n');
}

/** Render a crisp, shareable PNG receipt card using HTML5 Canvas */
export function downloadSnapshotPNG(group: SplitGroup) {
  const b = computeGroupBalances(group);
  const width = 820;
  const rowH = 34;
  const height =
    250 +
    Math.max(1, group.expenses.length) * 44 +
    group.members.length * rowH +
    Math.max(1, b.transfers.length) * 38 +
    (group.upiId ? 54 : 0);

  const canvas = document.createElement('canvas');
  const scale = 2;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = '#0B0D12';
  ctx.fillRect(0, 0, width, height);

  // Card container
  ctx.fillStyle = '#12151E';
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(24, 24, width - 48, height - 48, 20);
  ctx.fill();
  ctx.stroke();

  let y = 66;
  // Header
  ctx.fillStyle = '#10B981';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`ORBIT HUB · SPLIT SNAPSHOT · ${group.tag.toUpperCase()}`, 52, y);

  y += 32;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(group.name, 52, y);

  ctx.fillStyle = '#10B981';
  ctx.font = 'bold 24px monospace';
  const totalTxt = formatINR(b.totalSpend);
  ctx.fillText(totalTxt, width - 52 - ctx.measureText(totalTxt).width, y);

  y += 24;
  ctx.fillStyle = '#94A3B8';
  ctx.font = '13px sans-serif';
  ctx.fillText(`Date: ${group.date}   |   Members: ${group.members.join(', ')}`, 52, y);

  y += 22;
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(52, y);
  ctx.lineTo(width - 52, y);
  ctx.stroke();

  // Spends Section
  y += 28;
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('SPENDS BREAKDOWN', 52, y);
  y += 18;

  if (group.expenses.length === 0) {
    y += 16;
    ctx.fillStyle = '#64748B';
    ctx.font = '13px sans-serif';
    ctx.fillText('No spends recorded yet.', 52, y);
    y += 14;
  } else {
    for (const exp of group.expenses) {
      y += 20;
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`${exp.title}`, 52, y);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '12px sans-serif';
      ctx.fillText(`Paid by ${exp.paidBy}`, 320, y);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px monospace';
      const amtStr = formatINR(exp.amount);
      ctx.fillText(amtStr, width - 52 - ctx.measureText(amtStr).width, y);

      y += 18;
      const splitLine = Object.entries(exp.shares)
        .filter(([, v]) => v > 0)
        .map(([m, v]) => `${m}: ${formatINR(v)}`)
        .join('  ·  ');
      ctx.fillStyle = '#64748B';
      ctx.font = '11px sans-serif';
      ctx.fillText(splitLine.slice(0, 105), 52, y);
      y += 6;
    }
  }

  // Per-Person Summary
  y += 22;
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(52, y);
  ctx.lineTo(width - 52, y);
  ctx.stroke();

  y += 26;
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('PER-PERSON SPLIT', 52, y);
  y += 14;

  for (const m of group.members) {
    y += 28;
    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(m, 52, y);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '13px monospace';
    ctx.fillText(`Paid: ${formatINR(b.paid[m] || 0)}`, 210, y);
    ctx.fillText(`Share: ${formatINR(b.share[m] || 0)}`, 400, y);

    const netVal = b.net[m] || 0;
    ctx.fillStyle = netVal > 0.5 ? '#10B981' : netVal < -0.5 ? '#FB7185' : '#94A3B8';
    ctx.font = 'bold 13px monospace';
    const netStr =
      netVal > 0.5
        ? `+${formatINR(netVal)}`
        : netVal < -0.5
        ? `-${formatINR(-netVal)}`
        : 'Settled';
    ctx.fillText(netStr, width - 52 - ctx.measureText(netStr).width, y);
  }

  // Settlements Box
  y += 28;
  ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
  ctx.beginPath();
  ctx.roundRect(48, y, width - 96, 38 + Math.max(1, b.transfers.length) * 34, 14);
  ctx.fill();
  ctx.stroke();

  y += 26;
  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('WHO PAYS WHOM (SIMPLIFIED SETTLEMENTS)', 66, y);

  if (b.transfers.length === 0) {
    y += 28;
    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('All settled up! No pending transfers.', 66, y);
  } else {
    for (const t of b.transfers) {
      y += 30;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`${t.from}  →  ${t.to}`, 66, y);

      ctx.fillStyle = '#34D399';
      ctx.font = 'bold 16px monospace';
      const amtStr = formatINR(t.amount);
      ctx.fillText(amtStr, width - 66 - ctx.measureText(amtStr).width, y);
    }
  }

  if (group.upiId) {
    y += 42;
    ctx.fillStyle = '#A5B4FC';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`UPI ID: ${group.upiId}`, 52, y);
  }

  const link = document.createElement('a');
  link.download = `${group.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-split-snapshot.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function buildUpiPayLink(upiId: string, payeeName: string, amount: number, note: string): string {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: payeeName.trim(),
    am: amount.toFixed(2),
    cu: 'INR',
    tn: note.trim().slice(0, 60),
  });
  return `upi://pay?${params.toString()}`;
}
