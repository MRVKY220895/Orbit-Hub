import React, { useMemo, useState } from 'react';
import { orbitConfirm } from '../../../shell/ConfirmDialog';
import {
  Users,
  Plus,
  Trash2,
  X,
  Copy,
  Check,
  Image as ImageIcon,
  ArrowRight,
  CheckCircle2,
  Link2,
  UserPlus,
  Receipt,
  Sparkles,
  Share2,
  ExternalLink,
  BookUser,
} from 'lucide-react';
import { formatINR, type ComputedAccount } from '../store';
import type { SplitContact, SplitExpense, SplitGroup, SplitSettlement } from '../types';

interface SplitsViewProps {
  groups: SplitGroup[];
  contacts?: SplitContact[];
  accounts: ComputedAccount[];
  categories: string[];
  onSaveGroups: (next: SplitGroup[]) => void;
  onSaveContacts?: (next: SplitContact[]) => void;
  onSyncExpenseToFinance: (
    account: string,
    category: string,
    amount: number,
    notes: string
  ) => void;
  onSyncReimbursementToFinance: (
    account: string,
    amount: number,
    notes: string
  ) => void;
}

interface TransferSuggestion {
  from: string;
  to: string;
  amount: number;
}

/**
 * Compute per-member Paid, Share, Net Balance, and Minimum-Transfer Settlement Plan
 */
function computeGroupBalances(group: SplitGroup) {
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
function buildTextSnapshot(group: SplitGroup): string {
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
function downloadSnapshotPNG(group: SplitGroup) {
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

function buildUpiPayLink(upiId: string, payeeName: string, amount: number, note: string): string {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: payeeName.trim(),
    am: amount.toFixed(2),
    cu: 'INR',
    tn: note.trim().slice(0, 60),
  });
  return `upi://pay?${params.toString()}`;
}

export const SplitsView: React.FC<SplitsViewProps> = ({
  groups,
  contacts = [],
  accounts,
  categories,
  onSaveGroups,
  onSaveContacts,
  onSyncExpenseToFinance,
  onSyncReimbursementToFinance,
}) => {
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(groups[0]?.id || null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedPayKey, setCopiedPayKey] = useState<string | null>(null);

  // Friends & UPI Directory panel state
  const [showFriendsDir, setShowFriendsDir] = useState(false);
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cUpi, setCUpi] = useState('');
  const [cPhone, setCPhone] = useState('');

  // Create Group form
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [gName, setGName] = useState('');
  const [gTag, setGTag] = useState<SplitGroup['tag']>('Movies');
  const [gDate, setGDate] = useState(new Date().toISOString().slice(0, 10));
  const [gMyName, setGMyName] = useState('Me');
  const [gFriends, setGFriends] = useState('');
  const [gUpi, setGUpi] = useState('');

  // Add Member inline
  const [newMemberName, setNewMemberName] = useState('');

  // Add Spend form
  const [showAddSpend, setShowAddSpend] = useState(false);
  const [sTitle, setSTitle] = useState('');
  const [sAmount, setSAmount] = useState('');
  const [sPaidBy, setSPaidBy] = useState('Me');
  const [sSplitMode, setSSplitMode] = useState<'equal' | 'exact' | 'percent'>('equal');
  const [sIncluded, setSIncluded] = useState<Record<string, boolean>>({});
  const [sCustomValues, setSCustomValues] = useState<Record<string, string>>({});
  const [sSyncToFinance, setSSyncToFinance] = useState(false);
  const [sSyncMode, setSSyncMode] = useState<'full' | 'my-share'>('full');
  const [sSyncAccount, setSSyncAccount] = useState(accounts[0]?.name || '');
  const [sSyncCategory, setSSyncCategory] = useState(categories[0] || 'others');

  // Settle modal state
  const [settlingTransfer, setSettlingTransfer] = useState<TransferSuggestion | null>(null);
  const [settleSync, setSettleSync] = useState(true);
  const [settleAccount, setSettleAccount] = useState(accounts[0]?.name || '');

  const lookupUpiForMember = (memberName: string, group?: SplitGroup | null): string => {
    const low = memberName.trim().toLowerCase();
    if (group && low === group.myName.trim().toLowerCase() && group.upiId?.trim()) {
      return group.upiId.trim();
    }
    const found = contacts.find((c) => c.name.trim().toLowerCase() === low && c.upiId?.trim());
    if (found?.upiId) return found.upiId.trim();
    if (group && low === group.myName.trim().toLowerCase()) {
      const meContact = contacts.find((c) => c.name.trim().toLowerCase() === 'me' && c.upiId?.trim());
      if (meContact?.upiId) return meContact.upiId.trim();
    }
    return '';
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim() || !onSaveContacts) return;
    if (editingContactId) {
      onSaveContacts(
        contacts.map((c) =>
          c.id === editingContactId
            ? { ...c, name: cName.trim(), upiId: cUpi.trim() || undefined, phone: cPhone.trim() || undefined }
            : c
        )
      );
    } else {
      const next: SplitContact = {
        id: `cnt_${Date.now().toString(36)}`,
        name: cName.trim(),
        upiId: cUpi.trim() || undefined,
        phone: cPhone.trim() || undefined,
      };
      onSaveContacts([...contacts, next]);
    }
    setEditingContactId(null);
    setCName('');
    setCUpi('');
    setCPhone('');
  };

  const handleCopyPayLink = async (key: string, upiLink: string) => {
    try {
      await navigator.clipboard.writeText(upiLink);
      setCopiedPayKey(key);
      setTimeout(() => setCopiedPayKey(null), 2000);
    } catch {
      /* ignore */
    }
  };

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) || groups[0] || null,
    [groups, selectedGroupId]
  );

  // Global totals across all groups
  const globalTotals = useMemo(() => {
    let owedToMe = 0;
    let iOwe = 0;
    for (const g of groups) {
      const b = computeGroupBalances(g);
      if (b.myNet > 0.5) owedToMe += b.myNet;
      else if (b.myNet < -0.5) iOwe += -b.myNet;
    }
    return {
      owedToMe: Math.round(owedToMe * 100) / 100,
      iOwe: Math.round(iOwe * 100) / 100,
    };
  }, [groups]);

  const activeBalances = useMemo(
    () => (activeGroup ? computeGroupBalances(activeGroup) : null),
    [activeGroup]
  );

  const updateActiveGroup = (updater: (g: SplitGroup) => SplitGroup) => {
    if (!activeGroup) return;
    const now = new Date().toISOString();
    onSaveGroups(
      groups.map((g) => (g.id === activeGroup.id ? { ...updater(g), updatedAt: now } : g))
    );
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gName.trim()) return;
    const myLabel = gMyName.trim() || 'Me';
    const others = gFriends
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && s.toLowerCase() !== myLabel.toLowerCase());
    const members = Array.from(new Set([myLabel, ...others]));
    const now = new Date().toISOString();
    const next: SplitGroup = {
      id: `grp_${Date.now().toString(36)}`,
      name: gName.trim(),
      tag: gTag,
      date: gDate,
      members,
      myName: myLabel,
      upiId: gUpi.trim() || undefined,
      expenses: [],
      settlements: [],
      createdAt: now,
      updatedAt: now,
    };
    onSaveGroups([next, ...groups]);
    setSelectedGroupId(next.id);
    setGName('');
    setGFriends('');
    setShowNewGroup(false);
  };

  const openAddSpendForm = () => {
    if (!activeGroup) return;
    setSTitle('');
    setSAmount('');
    setSPaidBy(activeGroup.myName);
    setSSplitMode('equal');
    const inc: Record<string, boolean> = {};
    const vals: Record<string, string> = {};
    for (const m of activeGroup.members) {
      inc[m] = true;
      vals[m] = '';
    }
    setSIncluded(inc);
    setSCustomValues(vals);
    setSSyncToFinance(false);
    setSSyncAccount(accounts[0]?.name || '');
    setSSyncCategory(
      categories.find((c) => c.toLowerCase().includes(activeGroup.tag.toLowerCase().split(' ')[0])) ||
        categories[0] ||
        'others'
    );
    setShowAddSpend(true);
  };

  const handleAddSpend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup) return;
    const amt = parseFloat(sAmount);
    if (!sTitle.trim() || Number.isNaN(amt) || amt <= 0) return;

    const shares: Record<string, number> = {};
    if (sSplitMode === 'equal') {
      const participants = activeGroup.members.filter((m) => sIncluded[m] !== false);
      const count = participants.length || 1;
      const each = Math.round((amt / count) * 100) / 100;
      participants.forEach((m, idx) => {
        shares[m] =
          idx === participants.length - 1
            ? Math.round((amt - each * (count - 1)) * 100) / 100
            : each;
      });
    } else if (sSplitMode === 'exact') {
      for (const m of activeGroup.members) {
        const v = parseFloat(sCustomValues[m] || '0') || 0;
        if (v > 0) shares[m] = Math.round(v * 100) / 100;
      }
    } else {
      for (const m of activeGroup.members) {
        const pct = parseFloat(sCustomValues[m] || '0') || 0;
        if (pct > 0) shares[m] = Math.round(((amt * pct) / 100) * 100) / 100;
      }
    }

    const myShare = shares[activeGroup.myName] || 0;
    const shouldSync = sSyncToFinance && sSyncAccount;
    if (shouldSync) {
      const syncAmt = sSyncMode === 'full' ? amt : myShare;
      if (syncAmt > 0) {
        onSyncExpenseToFinance(
          sSyncAccount,
          sSyncCategory,
          syncAmt,
          `Split (${activeGroup.name}): ${sTitle.trim()}${sSyncMode === 'my-share' ? ' [My Share]' : ' [Paid Full]'}`
        );
      }
    }

    const exp: SplitExpense = {
      id: `exp_${Date.now().toString(36)}`,
      title: sTitle.trim(),
      amount: amt,
      paidBy: sPaidBy,
      date: new Date().toISOString().slice(0, 10),
      splitMode: sSplitMode,
      shares,
      syncedToFinance: Boolean(shouldSync),
      syncedAccount: shouldSync ? sSyncAccount : undefined,
      syncedCategory: shouldSync ? sSyncCategory : undefined,
      syncedMode: shouldSync ? sSyncMode : undefined,
    };

    updateActiveGroup((g) => ({ ...g, expenses: [exp, ...g.expenses] }));
    setShowAddSpend(false);
  };

  const handleConfirmSettlement = () => {
    if (!activeGroup || !settlingTransfer) return;
    const isIncomingToMe = settlingTransfer.to === activeGroup.myName;
    const isOutgoingFromMe = settlingTransfer.from === activeGroup.myName;
    const shouldSync = settleSync && settleAccount && (isIncomingToMe || isOutgoingFromMe);

    if (shouldSync) {
      if (isIncomingToMe) {
        onSyncReimbursementToFinance(
          settleAccount,
          settlingTransfer.amount,
          `Split Settlement (${activeGroup.name}): Received from ${settlingTransfer.from}`
        );
      } else if (isOutgoingFromMe) {
        onSyncExpenseToFinance(
          settleAccount,
          categories[0] || 'others',
          settlingTransfer.amount,
          `Split Settlement (${activeGroup.name}): Paid to ${settlingTransfer.to}`
        );
      }
    }

    const record: SplitSettlement = {
      id: `stl_${Date.now().toString(36)}`,
      from: settlingTransfer.from,
      to: settlingTransfer.to,
      amount: settlingTransfer.amount,
      date: new Date().toISOString().slice(0, 10),
      syncedToFinance: Boolean(shouldSync),
      syncedAccount: shouldSync ? settleAccount : undefined,
    };

    updateActiveGroup((g) => ({ ...g, settlements: [record, ...g.settlements] }));
    setSettlingTransfer(null);
  };

  const handleCopySnapshot = async (group: SplitGroup) => {
    const txt = buildTextSnapshot(group);
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedId(group.id);
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      window.prompt('Copy snapshot text:', txt);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Global Split KPIs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" />
            Group Splits & Shared Spends
          </h2>
          <p className="text-xs text-slate-400">
            Track movies, trips & outings, share instant PNG/WhatsApp split snapshots, and sync directly with your Finance Ledger
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSaveContacts && (
            <button
              type="button"
              onClick={() => setShowFriendsDir((v) => !v)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition ${
                showFriendsDir
                  ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300'
                  : 'bg-[#12151E] border-white/10 text-slate-200 hover:border-white/20'
              }`}
            >
              <BookUser className="w-3.5 h-3.5 text-indigo-400" />
              Friends &amp; UPI ({contacts.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowNewGroup((v) => !v)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition"
          >
            <Plus className="w-3.5 h-3.5" /> New Split Group
          </button>
        </div>
      </div>

      {/* Configurable Friends & UPI Directory */}
      {showFriendsDir && onSaveContacts && (
        <div className="rounded-2xl bg-[#12151E] border border-indigo-500/35 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                <BookUser className="w-4 h-4 text-indigo-400" />
                Friends &amp; Family UPI Directory
              </h3>
              <p className="text-[11px] text-slate-400">
                Save friends &amp; UPI IDs once (including &quot;Me&quot;) — auto-generates 1-click UPI &amp; WhatsApp payment links on every split
              </p>
            </div>
            <button type="button" onClick={() => setShowFriendsDir(false)} className="p-1 text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveContact} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Friend / Person Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Alex, Me, Priya"
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">UPI ID (for payment link)</label>
              <input
                type="text"
                placeholder="e.g. alex@upi"
                value={cUpi}
                onChange={(e) => setCUpi(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Phone (optional)</label>
              <input
                type="text"
                placeholder="e.g. 9876543210"
                value={cPhone}
                onChange={(e) => setCPhone(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
            <div className="flex gap-1.5">
              <button
                type="submit"
                className="flex-1 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs"
              >
                {editingContactId ? 'Update' : 'Add Friend'}
              </button>
              {editingContactId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingContactId(null);
                    setCName('');
                    setCUpi('');
                    setCPhone('');
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-white/5 text-slate-300 text-xs"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {contacts.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
              {contacts.map((cnt) => (
                <div
                  key={cnt.id}
                  className="p-2.5 rounded-xl bg-[#0B0D12] border border-white/6 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{cnt.name}</div>
                    <div className="text-[10px] font-mono-num text-indigo-300 truncate">
                      {cnt.upiId || 'No UPI ID set'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingContactId(cnt.id);
                        setCName(cnt.name);
                        setCUpi(cnt.upiId || '');
                        setCPhone(cnt.phone || '');
                      }}
                      className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-[10px] text-slate-300"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onSaveContacts(contacts.filter((x) => x.id !== cnt.id))}
                      className="p-1 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-2xl bg-[#12151E] border border-emerald-500/25">
          <span className="block text-[10px] uppercase tracking-wider text-emerald-400">Friends Owe You</span>
          <span className="text-2xl font-bold font-mono-num text-emerald-400">{formatINR(globalTotals.owedToMe)}</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#12151E] border border-rose-500/25">
          <span className="block text-[10px] uppercase tracking-wider text-rose-400">You Owe Friends</span>
          <span className="text-2xl font-bold font-mono-num text-rose-400">{formatINR(globalTotals.iOwe)}</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#12151E] border border-white/8">
          <span className="block text-[10px] uppercase tracking-wider text-slate-400">Active Split Groups</span>
          <span className="text-2xl font-bold font-mono-num text-white">{groups.length}</span>
        </div>
      </div>

      {/* Create New Group Form */}
      {showNewGroup && (
        <form
          onSubmit={handleCreateGroup}
          className="rounded-2xl bg-[#12151E] border border-emerald-500/35 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">Create New Split Group</span>
            <button type="button" onClick={() => setShowNewGroup(false)} className="p-1 text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[10px] text-slate-400 mb-1">Group / Event Name *</label>
              <input
                type="text"
                required
                autoFocus
                placeholder="e.g. Saturday Movie & Dinner, Pondicherry Trip"
                value={gName}
                onChange={(e) => setGName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Category</label>
              <select
                value={gTag}
                onChange={(e) => setGTag(e.target.value as SplitGroup['tag'])}
                className="w-full px-2.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
              >
                {(['Movies', 'Trip', 'Food & Dining', 'Outing', 'Shared Bills', 'Other'] as const).map((t) => (
                  <option key={t} value={t} className="bg-[#12151E]">{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Date</label>
              <input
                type="date"
                value={gDate}
                onChange={(e) => setGDate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Your Name</label>
              <input
                type="text"
                value={gMyName}
                onChange={(e) => setGMyName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[10px] text-slate-400 mb-1">Friends (comma separated)</label>
              <input
                type="text"
                placeholder="e.g. Alex, Priya, Sam"
                value={gFriends}
                onChange={(e) => setGFriends(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
              />
              {contacts.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {contacts
                    .filter((c) => c.name.toLowerCase() !== gMyName.trim().toLowerCase())
                    .map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          const existing = gFriends
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean);
                          if (!existing.some((x) => x.toLowerCase() === c.name.toLowerCase())) {
                            setGFriends([...existing, c.name].join(', '));
                          }
                        }}
                        className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 transition"
                      >
                        + {c.name}
                      </button>
                    ))}
                </div>
              )}
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Your UPI ID (optional, for snapshot)</label>
              <input
                type="text"
                placeholder="name@upi"
                value={gUpi}
                onChange={(e) => setGUpi(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewGroup(false)} className="px-4 py-2 rounded-xl bg-white/5 text-xs text-slate-300">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs">
              Create Group
            </button>
          </div>
        </form>
      )}

      {/* Main Split Workspace: Left Group List + Right Active Group Detail */}
      {groups.length === 0 ? (
        <div className="rounded-2xl bg-[#12151E] border border-dashed border-white/10 p-10 text-center space-y-2">
          <Sparkles className="w-6 h-6 text-emerald-400 mx-auto" />
          <p className="text-sm font-semibold text-white">No Split Groups Yet</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Click <strong>+ New Split Group</strong> to track movie tickets, outings, trips, or shared bills with friends, export a visual PNG/WhatsApp snapshot, and sync settlements to your Finance Ledger.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Group Selector List */}
          <div className="lg:col-span-4 space-y-2.5">
            {groups.map((g) => {
              const b = computeGroupBalances(g);
              const isActive = activeGroup?.id === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setSelectedGroupId(g.id);
                    setShowAddSpend(false);
                  }}
                  className={`w-full text-left p-3.5 rounded-2xl border transition space-y-1.5 ${
                    isActive
                      ? 'bg-[#12151E] border-emerald-500/45 shadow-sm'
                      : 'bg-[#12151E]/60 border-white/6 hover:border-white/15'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">
                      {g.tag}
                    </span>
                    <span className="text-[10px] font-mono-num text-slate-500">{g.date}</span>
                  </div>
                  <div className="text-sm font-bold text-white truncate">{g.name}</div>
                  <div className="flex items-center justify-between text-xs font-mono-num pt-1">
                    <span className="text-slate-400">
                      {g.members.length} people · {formatINR(b.totalSpend)}
                    </span>
                    <span
                      className={
                        b.myNet > 0.5
                          ? 'text-emerald-400 font-semibold'
                          : b.myNet < -0.5
                          ? 'text-rose-400 font-semibold'
                          : 'text-slate-500'
                      }
                    >
                      {b.myNet > 0.5
                        ? `+${formatINR(b.myNet)}`
                        : b.myNet < -0.5
                        ? `-${formatINR(-b.myNet)}`
                        : 'Settled'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Active Group Details */}
          {activeGroup && activeBalances && (
            <div className="lg:col-span-8 space-y-4">
              {/* Group Action Header + Snapshot Buttons */}
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300">
                        {activeGroup.tag}
                      </span>
                      <span className="text-xs font-mono-num text-slate-400">{activeGroup.date}</span>
                    </div>
                    <h3 className="text-base font-bold text-white mt-1">{activeGroup.name}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Total Spend: <strong className="font-mono-num text-white">{formatINR(activeBalances.totalSpend)}</strong> ·{' '}
                      {activeGroup.expenses.length} item{activeGroup.expenses.length !== 1 ? 's' : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopySnapshot(activeGroup)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 transition"
                    >
                      {copiedId === activeGroup.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copy WhatsApp Split
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadSnapshotPNG(activeGroup)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-xs font-semibold text-white transition"
                    >
                      <ImageIcon className="w-3.5 h-3.5" /> Save Snapshot PNG
                    </button>
                    <button
                      type="button"
                      onClick={openAddSpendForm}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Spend
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (await orbitConfirm({ title: 'Delete Split Group', message: `Delete split group "${activeGroup.name}"?` })) {
                          const next = groups.filter((g) => g.id !== activeGroup.id);
                          onSaveGroups(next);
                          setSelectedGroupId(next[0]?.id || null);
                        }
                      }}
                      title="Delete group"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Members Strip + Quick Add Friend */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/6">
                  {activeGroup.members.map((m) => (
                    <span
                      key={m}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                        m === activeGroup.myName
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-[#0B0D12] text-slate-200 border border-white/10'
                      }`}
                    >
                      {m}
                      {m !== activeGroup.myName && activeGroup.expenses.length === 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveGroup((g) => ({
                              ...g,
                              members: g.members.filter((x) => x !== m),
                            }))
                          }
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      placeholder="+ Add friend"
                      value={newMemberName}
                      onChange={(e) => setNewMemberName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newMemberName.trim()) {
                          e.preventDefault();
                          const nm = newMemberName.trim();
                          if (!activeGroup.members.includes(nm)) {
                            updateActiveGroup((g) => ({ ...g, members: [...g.members, nm] }));
                          }
                          setNewMemberName('');
                        }
                      }}
                      className="w-28 px-2.5 py-1 rounded-full bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
                    />
                    {newMemberName.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          const nm = newMemberName.trim();
                          if (!activeGroup.members.includes(nm)) {
                            updateActiveGroup((g) => ({ ...g, members: [...g.members, nm] }));
                          }
                          setNewMemberName('');
                        }}
                        className="p-1 rounded-full bg-emerald-500 text-slate-950"
                      >
                        <UserPlus className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Add Spend Form */}
              {showAddSpend && (
                <form
                  onSubmit={handleAddSpend}
                  className="rounded-2xl bg-[#12151E] border border-emerald-500/35 p-4 space-y-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Add Shared Spend</span>
                    <button type="button" onClick={() => setShowAddSpend(false)} className="p-1 text-slate-400 hover:text-white">
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-slate-400 mb-1">Spend Title *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        placeholder="e.g. Movie Tickets, Popcorn, Cab"
                        value={sTitle}
                        onChange={(e) => setSTitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Total Amount ₹ *</label>
                      <input
                        type="number"
                        required
                        step="0.01"
                        placeholder="e.g. 1600"
                        value={sAmount}
                        onChange={(e) => setSAmount(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Paid By</label>
                      <select
                        value={sPaidBy}
                        onChange={(e) => setSPaidBy(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
                      >
                        {activeGroup.members.map((m) => (
                          <option key={m} value={m} className="bg-[#12151E]">{m}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Split Mode Selector */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400">Split Mode:</span>
                      {(['equal', 'exact', 'percent'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setSSplitMode(mode)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                            sSplitMode === mode
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                              : 'bg-[#0B0D12] text-slate-400 border border-white/8'
                          }`}
                        >
                          {mode === 'equal' ? 'Equal Split' : mode === 'exact' ? 'Exact ₹' : 'Percentage %'}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {activeGroup.members.map((m) => {
                        const totalNum = parseFloat(sAmount) || 0;
                        const includedCount = activeGroup.members.filter((x) => sIncluded[x] !== false).length || 1;
                        return (
                          <div key={m} className="p-2 rounded-xl bg-[#0B0D12] border border-white/8 flex items-center justify-between gap-2 text-xs">
                            {sSplitMode === 'equal' ? (
                              <label className="flex items-center gap-2 cursor-pointer w-full justify-between">
                                <span className="flex items-center gap-1.5 text-slate-200 truncate">
                                  <input
                                    type="checkbox"
                                    checked={sIncluded[m] !== false}
                                    onChange={(e) => setSIncluded({ ...sIncluded, [m]: e.target.checked })}
                                    className="accent-emerald-500"
                                  />
                                  {m}
                                </span>
                                <span className="font-mono-num text-[11px] text-emerald-400">
                                  {sIncluded[m] !== false && totalNum > 0 ? formatINR(totalNum / includedCount) : '₹0'}
                                </span>
                              </label>
                            ) : (
                              <>
                                <span className="text-slate-200 truncate">{m}</span>
                                <input
                                  type="number"
                                  step="0.01"
                                  placeholder={sSplitMode === 'exact' ? '₹' : '%'}
                                  value={sCustomValues[m] || ''}
                                  onChange={(e) => setSCustomValues({ ...sCustomValues, [m]: e.target.value })}
                                  className="w-20 px-2 py-1 rounded-lg bg-[#12151E] border border-white/10 text-right font-mono-num text-xs text-white focus:outline-none"
                                />
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sync to Finance Ledger Toggle */}
                  <div className="rounded-xl bg-[#0B0D12] border border-indigo-500/25 p-3 space-y-2.5">
                    <label className="flex items-center gap-2 text-xs font-semibold text-indigo-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sSyncToFinance}
                        onChange={(e) => setSSyncToFinance(e.target.checked)}
                        className="accent-indigo-500"
                      />
                      <Link2 className="w-3.5 h-3.5" />
                      Sync this spend into my Finance Ledger
                    </label>
                    {sSyncToFinance && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Sync Amount</label>
                          <select
                            value={sSyncMode}
                            onChange={(e) => setSSyncMode(e.target.value as 'full' | 'my-share')}
                            className="w-full px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                          >
                            <option value="full" className="bg-[#12151E]">Full Paid Amount (track reimbursements)</option>
                            <option value="my-share" className="bg-[#12151E]">Only My Share</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Bank Account</label>
                          <select
                            value={sSyncAccount}
                            onChange={(e) => setSSyncAccount(e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                          >
                            {accounts.map((a) => (
                              <option key={a.name} value={a.name} className="bg-[#12151E]">{a.name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Category</label>
                          <select
                            value={sSyncCategory}
                            onChange={(e) => setSSyncCategory(e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                          >
                            {categories.map((c) => (
                              <option key={c} value={c} className="bg-[#12151E]">{c}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setShowAddSpend(false)} className="px-4 py-1.5 rounded-xl bg-white/5 text-xs text-slate-300">
                      Cancel
                    </button>
                    <button type="submit" className="px-5 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs">
                      Save Spend
                    </button>
                  </div>
                </form>
              )}

              {/* Who Pays Whom (Simplified Settlements) */}
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Who Pays Whom (Simplified Settlements)
                </h4>
                {activeBalances.transfers.length === 0 ? (
                  <p className="text-xs text-slate-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Everyone is settled up!
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeBalances.transfers.map((t, idx) => {
                      const payeeUpi = lookupUpiForMember(t.to, activeGroup);
                      const payKey = `${t.from}-${t.to}-${idx}`;
                      const upiUrl = payeeUpi
                        ? buildUpiPayLink(payeeUpi, t.to, t.amount, `${activeGroup.name} Split`)
                        : '';
                      const waText = payeeUpi
                        ? `Hi ${t.from}, please settle ${formatINR(t.amount)} to ${t.to} for "${activeGroup.name}".\nUPI ID: ${payeeUpi}\nPay Link: ${upiUrl}`
                        : `Hi ${t.from}, please settle ${formatINR(t.amount)} to ${t.to} for "${activeGroup.name}".`;
                      const waHref = `https://wa.me/?text=${encodeURIComponent(waText)}`;

                      return (
                      <div
                        key={payKey}
                        className="p-3 rounded-xl bg-[#0B0D12] border border-white/6 space-y-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-rose-300">{t.from}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                            <span className="font-bold text-emerald-400">{t.to}</span>
                            {payeeUpi && (
                              <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">
                                {payeeUpi}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num font-bold text-white">{formatINR(t.amount)}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setSettlingTransfer(t);
                                setSettleSync(t.to === activeGroup.myName || t.from === activeGroup.myName);
                                setSettleAccount(accounts[0]?.name || '');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-semibold transition"
                            >
                              Mark Settled
                            </button>
                          </div>
                        </div>

                        {/* Shareable UPI Payment Link Bar */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-white/5 text-[10px]">
                          {payeeUpi ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleCopyPayLink(payKey, upiUrl)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 transition"
                              >
                                {copiedPayKey === payKey ? (
                                  <><Check className="w-3 h-3 text-emerald-400" /> Copied UPI Link</>
                                ) : (
                                  <><Copy className="w-3 h-3 text-indigo-400" /> Copy Payment Link</>
                                )}
                              </button>
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 font-semibold transition"
                              >
                                <Share2 className="w-3 h-3" /> Share on WhatsApp
                              </a>
                              <a
                                href={upiUrl}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 font-semibold transition"
                              >
                                <ExternalLink className="w-3 h-3" /> Open UPI App
                              </a>
                            </>
                          ) : (
                            onSaveContacts && (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowFriendsDir(true);
                                  setEditingContactId(null);
                                  setCName(t.to);
                                  setCUpi('');
                                  setCPhone('');
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 transition"
                              >
                                <Plus className="w-3 h-3" /> Add {t.to}&apos;s UPI ID for Payment Link
                              </button>
                            )
                          )}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}

                {/* Confirm Settlement + Sync to Finance bar */}
                {settlingTransfer && (
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/35 p-3.5 space-y-2.5 text-xs">
                    <div className="font-semibold text-white">
                      Confirm settlement: {settlingTransfer.from} → {settlingTransfer.to} ({formatINR(settlingTransfer.amount)})
                    </div>
                    {(settlingTransfer.to === activeGroup.myName || settlingTransfer.from === activeGroup.myName) && (
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="flex items-center gap-1.5 text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settleSync}
                            onChange={(e) => setSettleSync(e.target.checked)}
                            className="accent-emerald-500"
                          />
                          <span>
                            {settlingTransfer.to === activeGroup.myName
                              ? 'Log reimbursement into bank:'
                              : 'Log payment from bank:'}
                          </span>
                        </label>
                        {settleSync && (
                          <select
                            value={settleAccount}
                            onChange={(e) => setSettleAccount(e.target.value)}
                            className="px-2 py-1 rounded-lg bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
                          >
                            {accounts.map((a) => (
                              <option key={a.name} value={a.name} className="bg-[#12151E]">{a.name}</option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleConfirmSettlement}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold"
                      >
                        Confirm Settled
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettlingTransfer(null)}
                        className="px-3 py-1.5 rounded-lg bg-white/5 text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Itemized Spends List */}
              <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Receipt className="w-3.5 h-3.5 text-indigo-400" />
                  Itemized Spends ({activeGroup.expenses.length})
                </h4>
                {activeGroup.expenses.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3 text-center">
                    Click <strong>+ Add Spend</strong> above to add tickets, food, or cabs.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeGroup.expenses.map((exp) => (
                      <div
                        key={exp.id}
                        className="p-3 rounded-xl bg-[#0B0D12] border border-white/6 flex flex-wrap items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-white">{exp.title}</span>
                            <span className="text-[10px] text-slate-400">Paid by {exp.paidBy}</span>
                            {exp.syncedToFinance && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                                Synced ✓
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-num mt-1">
                            {Object.entries(exp.shares)
                              .filter(([, v]) => v > 0)
                              .map(([m, v]) => `${m}: ${formatINR(v)}`)
                              .join(' · ')}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-bold font-mono-num text-white">{formatINR(exp.amount)}</span>
                          {!exp.syncedToFinance && accounts.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const myShare = exp.shares[activeGroup.myName] || exp.amount;
                                const syncAmt = exp.paidBy === activeGroup.myName ? exp.amount : myShare;
                                onSyncExpenseToFinance(
                                  accounts[0].name,
                                  categories[0] || 'others',
                                  syncAmt,
                                  `Split (${activeGroup.name}): ${exp.title}`
                                );
                                updateActiveGroup((g) => ({
                                  ...g,
                                  expenses: g.expenses.map((x) =>
                                    x.id === exp.id ? { ...x, syncedToFinance: true, syncedAccount: accounts[0].name } : x
                                  ),
                                }));
                              }}
                              title="Sync this spend to Finance Ledger"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 text-[10px] font-semibold transition"
                            >
                              <Link2 className="w-3 h-3" /> Sync
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveGroup((g) => ({
                                ...g,
                                expenses: g.expenses.filter((x) => x.id !== exp.id),
                              }))
                            }
                            className="p-1 text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
