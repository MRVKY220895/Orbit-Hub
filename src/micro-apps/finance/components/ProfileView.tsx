import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';
import {
  UserCircle2,
  TrendingUp,
  Coins,
  ShieldCheck,
  Plus,
  Trash2,
  X,
  Edit3,
  Check,
  Sparkles,
  HeartPulse,
  IndianRupee,
} from 'lucide-react';
import {
  createDefaultWealthProfile,
  formatINR,
  getMonthKey,
  inferCategoryKind,
  type ComputedAccount,
} from '../store';
import { computeLoanAnalytics } from '../loanEngine';
import { LoansSection } from './LoansSection';
import type {
  CategoryKind,
  InsurancePolicy,
  OtherAsset,
  SipHolding,
  Transaction,
  WealthProfile,
} from '../types';

interface ProfileViewProps {
  profile?: WealthProfile;
  accounts: ComputedAccount[];
  allTransactions: Transaction[];
  categoryKinds?: Record<string, CategoryKind>;
  onSaveProfile: (next: WealthProfile) => void;
  onLogSipPayment: (account: string, fundName: string, amount: number) => void;
}

const ALLOC_COLORS = ['#10B981', '#6366F1', '#F59E0B', '#06B6D4', '#EC4899', '#8B5CF6'];

function projectSipFutureValue(monthlySip: number, annualReturnPct: number, years: number, existingValue = 0): number {
  const r = annualReturnPct / 100 / 12;
  const n = years * 12;
  const existingGrown = existingValue * Math.pow(1 + r, n);
  if (monthlySip <= 0 || r <= 0) return Math.round(existingGrown + monthlySip * n);
  const sipFV = monthlySip * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
  return Math.round(existingGrown + sipFV);
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile: incomingProfile,
  accounts,
  allTransactions,
  categoryKinds,
  onSaveProfile,
  onLogSipPayment,
}) => {
  const profile = incomingProfile || createDefaultWealthProfile('My Household');

  // Household name inline edit
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(profile.householdName);

  // Add / Edit SIP form
  const [showAddSip, setShowAddSip] = useState(false);
  const [editingSipId, setEditingSipId] = useState<string | null>(null);
  const [sipFund, setSipFund] = useState('');
  const [sipCat, setSipCat] = useState<SipHolding['category']>('Flexi Cap');
  const [sipOwner, setSipOwner] = useState<SipHolding['owner']>('Joint');
  const [sipMonthly, setSipMonthly] = useState('5000');
  const [sipDay, setSipDay] = useState('5');
  const [sipInvested, setSipInvested] = useState('');
  const [sipCurrent, setSipCurrent] = useState('');
  const [sipAccount, setSipAccount] = useState(accounts[0]?.name || '');

  // Add / Edit Other Asset form (Gold, EPF/PPF, FD & Stocks)
  const [showAddAsset, setShowAddAsset] = useState(false);
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [assetName, setAssetName] = useState('');
  const [assetClass, setAssetClass] = useState<OtherAsset['assetClass']>('EPF / PPF');
  const [assetOwner, setAssetOwner] = useState<OtherAsset['owner']>('Joint');
  const [assetInvested, setAssetInvested] = useState('');
  const [assetCurrent, setAssetCurrent] = useState('');
  const [assetNote, setAssetNote] = useState('');

  // Add / Edit Insurance form
  const [showAddIns, setShowAddIns] = useState(false);
  const [editingInsId, setEditingInsId] = useState<string | null>(null);
  const [insName, setInsName] = useState('');
  const [insKind, setInsKind] = useState<InsurancePolicy['kind']>('Term Life');
  const [insCover, setInsCover] = useState('10000000');
  const [insPrem, setInsPrem] = useState('15000');
  const [insRenewal, setInsRenewal] = useState('May');
  const [insPerson, setInsPerson] = useState('Family');

  const updateProfile = (partial: Partial<WealthProfile>) => {
    onSaveProfile({
      ...profile,
      ...partial,
      updatedAt: new Date().toISOString(),
    });
  };

  // Compute True Net Worth & Asset Allocation
  const totals = useMemo(() => {
    const bankCash = accounts.reduce((s, a) => s + Math.max(0, a.balance), 0);
    const emergencyCash = accounts
      .filter((a) => a.name.toLowerCase().includes('emergency'))
      .reduce((s, a) => s + Math.max(0, a.balance), 0);

    const mfInvested = profile.sips.reduce((s, f) => s + (f.investedAmount || 0), 0);
    const mfCurrent = profile.sips.reduce((s, f) => s + (f.currentValue || 0), 0);
    const totalMonthlySip = profile.sips.reduce((s, f) => s + (f.monthlySip || 0), 0);

    const goldVal = profile.assets
      .filter((a) => a.assetClass === 'Gold')
      .reduce((s, a) => s + (a.currentValue || 0), 0);
    const fixedVal = profile.assets
      .filter((a) => a.assetClass === 'EPF / PPF' || a.assetClass === 'Fixed Deposit')
      .reduce((s, a) => s + (a.currentValue || 0), 0);
    const stocksVal = profile.assets
      .filter((a) => a.assetClass === 'Stocks')
      .reduce((s, a) => s + (a.currentValue || 0), 0);
    const otherAssetVal = profile.assets
      .filter((a) => a.assetClass === 'Real Estate / Other')
      .reduce((s, a) => s + (a.currentValue || 0), 0);

    const totalAssets = bankCash + mfCurrent + goldVal + fixedVal + stocksVal + otherAssetVal;
    const totalLiabilities = profile.liabilities.reduce(
      (s, l) => s + computeLoanAnalytics(l).livePrincipal,
      0
    );
    const trueNetWorth = totalAssets - totalLiabilities;
    const totalCover = profile.insurances.reduce((s, i) => s + (i.sumAssured || 0), 0);

    // Average monthly essential expenses (last 6 months) for Emergency Fund Runway
    const monthNeeds = new Map<string, number>();
    for (const t of allTransactions) {
      if (t.deletedAt || t.type !== 'expense') continue;
      if (inferCategoryKind(t.category, categoryKinds) !== 'need') continue;
      const mk = getMonthKey(t.timestamp);
      monthNeeds.set(mk, (monthNeeds.get(mk) || 0) + t.amount);
    }
    const recentMonths = Array.from(monthNeeds.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 6);
    const avgMonthlyNeed =
      recentMonths.length > 0
        ? recentMonths.reduce((s, [, v]) => s + v, 0) / recentMonths.length
        : 35000;
    const emergencyMonths = avgMonthlyNeed > 0 ? emergencyCash / avgMonthlyNeed : 0;

    const allocation = [
      { name: 'Bank & Cash', value: bankCash },
      { name: 'Mutual Funds / SIP', value: mfCurrent },
      { name: 'Gold', value: goldVal },
      { name: 'EPF / PPF / FD', value: fixedVal },
      { name: 'Stocks', value: stocksVal },
      { name: 'Other Assets', value: otherAssetVal },
    ].filter((x) => x.value > 0);

    return {
      bankCash,
      emergencyCash,
      mfInvested,
      mfCurrent,
      mfGain: mfCurrent - mfInvested,
      mfGainPct: mfInvested > 0 ? ((mfCurrent - mfInvested) / mfInvested) * 100 : 0,
      totalMonthlySip,
      totalAssets,
      totalLiabilities,
      trueNetWorth,
      totalCover,
      avgMonthlyNeed,
      emergencyMonths,
      allocation,
    };
  }, [accounts, profile, allTransactions, categoryKinds]);

  const handleAddSip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sipFund.trim()) return;
    const next: SipHolding = {
      id: editingSipId || `sip_${Date.now().toString(36)}`,
      fundName: sipFund.trim(),
      category: sipCat,
      owner: sipOwner,
      monthlySip: parseFloat(sipMonthly) || 0,
      sipDay: Math.min(31, Math.max(1, parseInt(sipDay, 10) || 5)),
      investedAmount: parseFloat(sipInvested) || 0,
      currentValue: parseFloat(sipCurrent) || 0,
      debitAccount: sipAccount,
    };
    if (editingSipId) {
      updateProfile({ sips: profile.sips.map((s) => (s.id === editingSipId ? next : s)) });
    } else {
      updateProfile({ sips: [...profile.sips, next] });
    }
    setEditingSipId(null);
    setSipFund('');
    setSipInvested('');
    setSipCurrent('');
    setShowAddSip(false);
  };

  const startEditSip = (f: SipHolding) => {
    setEditingSipId(f.id);
    setSipFund(f.fundName);
    setSipCat(f.category);
    setSipOwner(f.owner);
    setSipMonthly(String(f.monthlySip));
    setSipDay(String(f.sipDay));
    setSipInvested(f.investedAmount ? String(f.investedAmount) : '');
    setSipCurrent(f.currentValue ? String(f.currentValue) : '');
    setSipAccount(f.debitAccount || accounts[0]?.name || '');
    setShowAddSip(true);
  };

  const handleAddAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetName.trim()) return;
    const inv = parseFloat(assetInvested) || 0;
    const cur = parseFloat(assetCurrent) || inv;
    const next: OtherAsset = {
      id: editingAssetId || `ast_${Date.now().toString(36)}`,
      name: assetName.trim(),
      assetClass,
      owner: assetOwner,
      investedAmount: inv,
      currentValue: cur,
      note: assetNote.trim() || undefined,
    };
    if (editingAssetId) {
      updateProfile({ assets: profile.assets.map((a) => (a.id === editingAssetId ? next : a)) });
    } else {
      updateProfile({ assets: [...profile.assets, next] });
    }
    setEditingAssetId(null);
    setAssetName('');
    setAssetInvested('');
    setAssetCurrent('');
    setAssetNote('');
    setShowAddAsset(false);
  };

  const startEditAsset = (a: OtherAsset) => {
    setEditingAssetId(a.id);
    setAssetName(a.name);
    setAssetClass(a.assetClass);
    setAssetOwner(a.owner);
    setAssetInvested(a.investedAmount ? String(a.investedAmount) : '');
    setAssetCurrent(a.currentValue ? String(a.currentValue) : '');
    setAssetNote(a.note || '');
    setShowAddAsset(true);
  };

  const handleAddIns = (e: React.FormEvent) => {
    e.preventDefault();
    if (!insName.trim()) return;
    const next: InsurancePolicy = {
      id: editingInsId || `ins_${Date.now().toString(36)}`,
      name: insName.trim(),
      kind: insKind,
      sumAssured: parseFloat(insCover) || 0,
      annualPremium: parseFloat(insPrem) || 0,
      renewalMonth: insRenewal.trim() || 'Annual',
      coveredPerson: insPerson.trim() || 'Family',
    };
    if (editingInsId) {
      updateProfile({ insurances: profile.insurances.map((p) => (p.id === editingInsId ? next : p)) });
    } else {
      updateProfile({ insurances: [...profile.insurances, next] });
    }
    setEditingInsId(null);
    setInsName('');
    setShowAddIns(false);
  };

  const startEditIns = (pol: InsurancePolicy) => {
    setEditingInsId(pol.id);
    setInsName(pol.name);
    setInsKind(pol.kind);
    setInsCover(String(pol.sumAssured));
    setInsPrem(String(pol.annualPremium));
    setInsRenewal(pol.renewalMonth);
    setInsPerson(pol.coveredPerson);
    setShowAddIns(true);
  };

  return (
    <div className="space-y-6">
      {/* Household Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/25 to-indigo-500/25 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <UserCircle2 className="w-7 h-7" />
          </div>
          <div>
            {editingName ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  autoFocus
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      updateProfile({ householdName: nameInput.trim() || 'My Household' });
                      setEditingName(false);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#0B0D12] border border-emerald-500 text-sm font-bold text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    updateProfile({ householdName: nameInput.trim() || 'My Household' });
                    setEditingName(false);
                  }}
                  className="p-1 text-emerald-400"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setNameInput(profile.householdName);
                  setEditingName(true);
                }}
                className="flex items-center gap-2 group"
              >
                <h2 className="text-lg font-bold text-white tracking-tight group-hover:text-emerald-300 transition">
                  {profile.householdName} — Wealth Profile
                </h2>
                <Edit3 className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400" />
              </button>
            )}
            <p className="text-xs text-slate-400">
              Complete Net Worth, SIPs, Mutual Funds, Gold, Debt & Insurance — synced to your Google Drive DB
            </p>
          </div>
        </div>
      </div>

      {/* True Net Worth Hero + Asset Allocation Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-[#151B28] to-[#12151E] border border-white/8 p-5 flex flex-col justify-between space-y-5">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              True Household Net Worth
            </span>
            <div className="text-3xl sm:text-4xl font-extrabold font-mono-num text-white tracking-tight mt-1">
              {formatINR(totals.trueNetWorth)}
            </div>
            <div className="flex flex-wrap items-center gap-4 mt-3 text-xs font-mono-num">
              <span className="text-slate-300">
                Total Assets: <strong className="text-emerald-400">{formatINR(totals.totalAssets)}</strong>
              </span>
              <span className="text-slate-600">−</span>
              <span className="text-slate-300">
                Liabilities: <strong className="text-rose-400">{formatINR(totals.totalLiabilities)}</strong>
              </span>
            </div>
          </div>

          {/* 3 Financial Health Scorecard Pills */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-white/8">
            <div className="p-3 rounded-xl bg-[#0B0D12]/80 border border-white/6">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                <HeartPulse className="w-3.5 h-3.5 text-emerald-400" /> Emergency Runway
              </div>
              <div className="text-lg font-bold font-mono-num text-white">
                {totals.emergencyMonths.toFixed(1)}{' '}
                <span className="text-xs font-normal text-slate-400">months</span>
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Target: 6 mos ({formatINR(totals.avgMonthlyNeed * 6, true)})
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0B0D12]/80 border border-white/6">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                <TrendingUp className="w-3.5 h-3.5 text-indigo-400" /> Monthly SIPs
              </div>
              <div className="text-lg font-bold font-mono-num text-indigo-300">
                {formatINR(totals.totalMonthlySip)}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {profile.sips.length} active fund{profile.sips.length !== 1 ? 's' : ''} · {formatINR(totals.mfCurrent, true)} val
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0B0D12]/80 border border-white/6">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-400" /> Total Protection
              </div>
              <div className="text-lg font-bold font-mono-num text-sky-300">
                {formatINR(totals.totalCover, true)}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {profile.insurances.length} active polic{profile.insurances.length !== 1 ? 'ies' : 'y'}
              </div>
            </div>
          </div>
        </div>

        {/* Asset Allocation Donut */}
        <div className="lg:col-span-5 rounded-2xl bg-[#12151E] border border-white/8 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-white">Asset Allocation</h3>
            <span className="text-[11px] font-mono-num text-slate-400">
              {formatINR(totals.totalAssets, true)}
            </span>
          </div>
          {totals.allocation.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-500 text-center">
              Add bank balances, SIPs, Gold, or FDs to see your Asset Allocation breakdown.
            </div>
          ) : (
            <div className="grid grid-cols-2 items-center gap-3">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={totals.allocation}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={2}
                    >
                      {totals.allocation.map((entry, idx) => (
                        <Cell key={entry.name} fill={ALLOC_COLORS[idx % ALLOC_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0B0D12', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '10px', fontSize: '12px', color: '#F8FAFC' }}
                      itemStyle={{ color: '#F8FAFC' }}
                      labelStyle={{ color: '#94A3B8' }}
                      formatter={(v) => formatINR(Number(v))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 text-xs">
                {totals.allocation.map((item, idx) => {
                  const pct = totals.totalAssets > 0 ? Math.round((item.value / totals.totalAssets) * 100) : 0;
                  return (
                    <div key={item.name} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: ALLOC_COLORS[idx % ALLOC_COLORS.length] }}
                        />
                        <span className="text-slate-200 font-medium truncate" title={item.name}>
                          {item.name}
                        </span>
                      </div>
                      <span className="font-mono-num text-white font-semibold shrink-0">{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ===================================================================
          MUTUAL FUNDS & SIP PORTFOLIO + WEALTH PROJECTOR
         =================================================================== */}
      <div className="rounded-2xl bg-[#12151E] border border-white/8 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Mutual Funds & SIP Investments
            </h3>
            <p className="text-xs text-slate-400">
              Invested <strong className="font-mono-num text-slate-200">{formatINR(totals.mfInvested)}</strong> · Current{' '}
              <strong className="font-mono-num text-white">{formatINR(totals.mfCurrent)}</strong> · Gain{' '}
              <strong className={`font-mono-num ${totals.mfGain >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {totals.mfGain >= 0 ? '+' : ''}
                {formatINR(totals.mfGain)} ({totals.mfGainPct.toFixed(1)}%)
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingSipId(null);
              setSipFund('');
              setSipInvested('');
              setSipCurrent('');
              setShowAddSip((v) => !v);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Add SIP / Fund
          </button>
        </div>

        {showAddSip && (
          <form
            onSubmit={handleAddSip}
            className="rounded-xl bg-[#0B0D12] border border-emerald-500/35 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">Fund Name</label>
              <input
                type="text"
                required
                autoFocus
                placeholder="e.g. Parag Parikh Flexi Cap / Nifty 50 Index"
                value={sipFund}
                onChange={(e) => setSipFund(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Category</label>
              <select
                value={sipCat}
                onChange={(e) => setSipCat(e.target.value as SipHolding['category'])}
                className="w-full px-2.5 py-2 rounded-xl bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="Index / Large Cap" className="bg-[#12151E]">Index / Large Cap</option>
                <option value="Flexi Cap" className="bg-[#12151E]">Flexi Cap</option>
                <option value="Mid Cap" className="bg-[#12151E]">Mid Cap</option>
                <option value="Small Cap" className="bg-[#12151E]">Small Cap</option>
                <option value="ELSS Tax Saver" className="bg-[#12151E]">ELSS Tax Saver</option>
                <option value="Debt / Liquid" className="bg-[#12151E]">Debt / Liquid</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Owner & Debit Bank</label>
              <div className="flex gap-1.5">
                <select
                  value={sipOwner}
                  onChange={(e) => setSipOwner(e.target.value as SipHolding['owner'])}
                  className="w-24 px-2 py-2 rounded-xl bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                >
                  <option value="Joint" className="bg-[#12151E]">Joint</option>
                  <option value="Primary" className="bg-[#12151E]">Primary</option>
                  <option value="Partner" className="bg-[#12151E]">Partner</option>
                </select>
                <select
                  value={sipAccount}
                  onChange={(e) => setSipAccount(e.target.value)}
                  className="flex-1 min-w-0 px-2 py-2 rounded-xl bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                >
                  {accounts.map((a) => (
                    <option key={a.name} value={a.name} className="bg-[#12151E]">{a.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Monthly SIP ₹</label>
              <input
                type="number"
                step="500"
                value={sipMonthly}
                onChange={(e) => setSipMonthly(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">SIP Day (1–31)</label>
              <input
                type="number"
                min="1"
                max="31"
                value={sipDay}
                onChange={(e) => setSipDay(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Invested ₹ / Current ₹</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  placeholder="Invested"
                  value={sipInvested}
                  onChange={(e) => setSipInvested(e.target.value)}
                  className="w-1/2 px-2 py-2 rounded-xl bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                />
                <input
                  type="number"
                  placeholder="Current"
                  value={sipCurrent}
                  onChange={(e) => setSipCurrent(e.target.value)}
                  className="w-1/2 px-2 py-2 rounded-xl bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                />
              </div>
            </div>
            <div className="flex gap-1.5">
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs h-[34px]"
              >
                {editingSipId ? 'Update Fund' : 'Save Fund'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddSip(false);
                  setEditingSipId(null);
                }}
                className="px-2.5 py-2 rounded-xl bg-white/5 text-slate-400 hover:text-white h-[34px]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {profile.sips.length === 0 ? (
          <div className="rounded-xl bg-[#0B0D12]/60 border border-dashed border-white/10 p-6 text-center space-y-1">
            <p className="text-xs font-medium text-slate-300">No Mutual Funds or SIPs added yet.</p>
            <p className="text-[11px] text-slate-500">
              Click <strong>+ Add SIP / Fund</strong> above to track your investments, returns, and 5/10/15-year wealth projections.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {profile.sips.map((f) => {
              const gain = f.currentValue - f.investedAmount;
              const gainPct = f.investedAmount > 0 ? (gain / f.investedAmount) * 100 : 0;
              return (
                <div
                  key={f.id}
                  className="rounded-xl bg-[#0B0D12] border border-white/8 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">
                          {f.category}
                        </span>
                        <span className="text-[10px] text-slate-500">{f.owner} · Day {f.sipDay}</span>
                      </div>
                      <h4 className="text-sm font-bold text-white truncate mt-1">{f.fundName}</h4>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {f.monthlySip > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onLogSipPayment(f.debitAccount || accounts[0]?.name || '', f.fundName, f.monthlySip)
                          }
                          title="Log this month's SIP debit in Ledger"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-[10px] font-semibold transition"
                        >
                          <IndianRupee className="w-3 h-3" /> Log SIP
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => startEditSip(f)}
                        title="Edit fund details"
                        className="p-1 text-slate-500 hover:text-emerald-400"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateProfile({ sips: profile.sips.filter((x) => x.id !== f.id) })}
                        className="p-1 text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs font-mono-num pt-2 border-t border-white/6">
                    <div>
                      <span className="block text-[10px] text-slate-500">Monthly SIP</span>
                      <span className="text-indigo-300 font-semibold">{formatINR(f.monthlySip)}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Invested</span>
                      <input
                        type="number"
                        value={f.investedAmount}
                        onChange={(e) =>
                          updateProfile({
                            sips: profile.sips.map((x) =>
                              x.id === f.id ? { ...x, investedAmount: parseFloat(e.target.value) || 0 } : x
                            ),
                          })
                        }
                        className="w-full bg-transparent border-b border-white/10 focus:border-emerald-500 text-slate-200 focus:outline-none"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Current Val</span>
                      <input
                        type="number"
                        value={f.currentValue}
                        onChange={(e) =>
                          updateProfile({
                            sips: profile.sips.map((x) =>
                              x.id === f.id ? { ...x, currentValue: parseFloat(e.target.value) || 0 } : x
                            ),
                          })
                        }
                        className="w-full bg-transparent border-b border-emerald-500/30 focus:border-emerald-500 text-white font-semibold focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-mono-num">
                    <span className="text-slate-500">Unrealized P&L</span>
                    <span className={gain >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                      {gain >= 0 ? '+' : ''}
                      {formatINR(gain)} ({gainPct.toFixed(1)}%)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* SIP Compounding Wealth Projector */}
        <div className="rounded-xl bg-gradient-to-r from-[#151B28] to-[#0B0D12] border border-indigo-500/20 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
            <div>
              <div className="text-xs font-bold text-white">SIP Compounding Wealth Projector</div>
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <span>Expected Return:</span>
                <input
                  type="number"
                  min="4"
                  max="24"
                  step="0.5"
                  value={profile.expectedSipReturnPct}
                  onChange={(e) => updateProfile({ expectedSipReturnPct: parseFloat(e.target.value) || 12 })}
                  className="w-14 px-1.5 py-0.5 rounded bg-[#12151E] border border-white/10 font-mono-num text-xs text-emerald-400 text-center focus:outline-none"
                />
                <span>% p.a. on {formatINR(totals.totalMonthlySip)}/mo SIP</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 font-mono-num text-xs">
            {[5, 10, 15].map((yrs) => (
              <div key={yrs} className="text-right">
                <span className="block text-[10px] text-slate-500">In {yrs} Years</span>
                <span className="text-sm font-bold text-emerald-400">
                  {formatINR(
                    projectSipFutureValue(totals.totalMonthlySip, profile.expectedSipReturnPct, yrs, totals.mfCurrent),
                    true
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ===================================================================
          LIABILITIES & LOANS (UNIVERSAL PDF STATEMENT PARSER + AMORTIZATION)
         =================================================================== */}
      <LoansSection
        liabilities={profile.liabilities}
        onSaveLiabilities={(liabilities) => updateProfile({ liabilities })}
      />

      {/* ===================================================================
          GOLD, EPF / PPF / FD & STOCKS
         =================================================================== */}
      <div className="rounded-2xl bg-[#12151E] border border-white/8 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Coins className="w-4 h-4 text-amber-400" /> Gold, EPF / PPF, FD & Stocks
          </h3>
          <button
            type="button"
            onClick={() => {
              setEditingAssetId(null);
              setAssetName('');
              setAssetInvested('');
              setAssetCurrent('');
              setAssetNote('');
              setShowAddAsset((v) => !v);
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Add Asset
          </button>
        </div>

        {showAddAsset && (
          <form onSubmit={handleAddAsset} className="p-3.5 rounded-xl bg-[#0B0D12] border border-emerald-500/30 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">
                {editingAssetId ? 'Edit Asset' : 'Add Gold / EPF / PPF / FD / Stocks'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowAddAsset(false);
                  setEditingAssetId(null);
                }}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Asset Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. EPF / PPF / HDFC FD / Digital Gold"
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Asset Class</label>
                <select
                  value={assetClass}
                  onChange={(e) => setAssetClass(e.target.value as OtherAsset['assetClass'])}
                  className="w-full px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                >
                  <option value="Gold" className="bg-[#12151E]">Gold</option>
                  <option value="EPF / PPF" className="bg-[#12151E]">EPF / PPF</option>
                  <option value="Fixed Deposit" className="bg-[#12151E]">Fixed Deposit</option>
                  <option value="Stocks" className="bg-[#12151E]">Stocks</option>
                  <option value="Real Estate / Other" className="bg-[#12151E]">Real Estate / Other</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Owner</label>
                <select
                  value={assetOwner}
                  onChange={(e) => setAssetOwner(e.target.value as OtherAsset['owner'])}
                  className="w-full px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                >
                  <option value="Joint" className="bg-[#12151E]">Joint</option>
                  <option value="Primary" className="bg-[#12151E]">Primary</option>
                  <option value="Partner" className="bg-[#12151E]">Partner</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Invested Amount ₹</label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="How much you put in"
                  value={assetInvested}
                  onChange={(e) => setAssetInvested(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Current Value ₹</label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="Current market value"
                  value={assetCurrent}
                  onChange={(e) => setAssetCurrent(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Note (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. 22K coins / 7.1% PPF"
                  value={assetNote}
                  onChange={(e) => setAssetNote(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowAddAsset(false);
                  setEditingAssetId(null);
                }}
                className="px-3 py-1 rounded-lg bg-white/5 text-xs text-slate-400"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs">
                {editingAssetId ? 'Update Asset' : 'Save Asset'}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {profile.assets.map((a) => {
            const gain = a.currentValue - a.investedAmount;
            return (
              <div key={a.id} className="p-3 rounded-xl bg-[#0B0D12] border border-white/6 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 uppercase">
                      {a.assetClass}
                    </span>
                    <span className="text-[10px] text-slate-500">{a.owner}</span>
                  </div>
                  <div className="text-xs font-semibold text-white truncate mt-1">{a.name}</div>
                  <div className="text-[10px] text-slate-500 font-mono-num">
                    Invested: {formatINR(a.investedAmount, true)}
                    {a.note ? ` · ${a.note}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="text-right font-mono-num">
                    <div className="text-xs font-bold text-white">{formatINR(a.currentValue)}</div>
                    <div className={`text-[10px] ${gain >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {gain >= 0 ? '+' : ''}
                      {formatINR(gain, true)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => startEditAsset(a)}
                    title="Edit asset"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-white/5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateProfile({ assets: profile.assets.filter((x) => x.id !== a.id) })}
                    title="Delete asset"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          {profile.assets.length === 0 && (
            <p className="text-xs text-slate-500 py-4 text-center col-span-full">No additional assets added yet.</p>
          )}
        </div>
      </div>

      {/* ===================================================================
          INSURANCE & FAMILY PROTECTION
         =================================================================== */}
      <div className="rounded-2xl bg-[#12151E] border border-white/8 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-sky-400" /> Insurance & Family Protection
            </h3>
            <p className="text-xs text-slate-400">
              Combined cover: <strong className="font-mono-num text-sky-300">{formatINR(totals.totalCover, true)}</strong> · Annual premiums:{' '}
              <strong className="font-mono-num text-slate-200">
                {formatINR(profile.insurances.reduce((s, i) => s + i.annualPremium, 0))}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingInsId(null);
              setInsName('');
              setInsKind('Term Life');
              setInsCover('10000000');
              setInsPrem('15000');
              setInsRenewal('May');
              setInsPerson('Family');
              setShowAddIns((v) => !v);
            }}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Add Policy
          </button>
        </div>

        {showAddIns && (
          <form onSubmit={handleAddIns} className="p-3.5 rounded-xl bg-[#0B0D12] border border-sky-500/30 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">
                {editingInsId ? 'Edit Insurance Policy' : 'Add Insurance Policy'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowAddIns(false);
                  setEditingInsId(null);
                }}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end">
              <div className="sm:col-span-2">
                <label className="block text-[10px] text-slate-400 mb-1">Policy Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. HDFC Ergo Health"
                  value={insName}
                  onChange={(e) => setInsName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Type</label>
                <select
                  value={insKind}
                  onChange={(e) => setInsKind(e.target.value as InsurancePolicy['kind'])}
                  className="w-full px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                >
                  <option value="Term Life" className="bg-[#12151E]">Term Life</option>
                  <option value="Health" className="bg-[#12151E]">Health</option>
                  <option value="Parents Health" className="bg-[#12151E]">Parents Health</option>
                  <option value="Vehicle" className="bg-[#12151E]">Vehicle</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Covered Person</label>
                <input
                  type="text"
                  placeholder="e.g. Self / Family"
                  value={insPerson}
                  onChange={(e) => setInsPerson(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Sum Assured ₹</label>
                <input
                  type="number"
                  value={insCover}
                  onChange={(e) => setInsCover(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Premium /yr & Renewal</label>
                <div className="flex gap-1">
                  <input
                    type="number"
                    placeholder="₹/yr"
                    value={insPrem}
                    onChange={(e) => setInsPrem(e.target.value)}
                    className="w-1/2 px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Month"
                    value={insRenewal}
                    onChange={(e) => setInsRenewal(e.target.value)}
                    className="w-1/2 px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowAddIns(false);
                  setEditingInsId(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-white/5 text-xs text-slate-400"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-semibold text-xs">
                {editingInsId ? 'Update Policy' : 'Save Policy'}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {profile.insurances.map((pol) => (
            <div key={pol.id} className="p-3.5 rounded-xl bg-[#0B0D12] border border-white/6 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">
                      {pol.kind}
                    </span>
                    <span className="text-[10px] text-slate-500">{pol.coveredPerson}</span>
                  </div>
                  <div className="text-xs font-bold text-white mt-1">{pol.name}</div>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditIns(pol)}
                    title="Edit policy"
                    className="p-1 text-slate-400 hover:text-sky-400"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateProfile({ insurances: profile.insurances.filter((x) => x.id !== pol.id) })}
                    title="Delete policy"
                    className="p-1 text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs font-mono-num pt-1 border-t border-white/6">
                <span className="text-sky-300 font-bold">{formatINR(pol.sumAssured, true)} cover</span>
                <span className="text-slate-400">{formatINR(pol.annualPremium, true)}/yr · {pol.renewalMonth}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
