import React, { useMemo, useState } from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import {
  Plus,
  Trash2,
  Send,
  Edit3,
  ChevronUp,
  ExternalLink,
  Layers,
} from 'lucide-react';
import { formatINR } from '../../store';
import { getAccountBadge, getCategoryIcon } from '../../icons';
import type { PaydayPlanController } from './usePaydayPlan';

type BucketFilter = 'all' | 'over' | 'roll' | 'reset' | 'override';

export const PaydayBucketsSection: React.FC<{ ctx: PaydayPlanController }> = ({ ctx }) => {
  const {
    accounts,
    categories,
    customAccountIcons,
    customCategoryIcons,
    envelopesByAccount,
    handleAddEnvelope,
    handleClearAccountRolloverOverrides,
    handleDeleteEnvelope,
    handleEnvelopeAmountChange,
    handleMoveEnvelopeToAccount,
    handleSetBucketRollover,
    inlineAddTarget,
    newAmount,
    newCategory,
    newLabel,
    newSubCategory,
    onOpenCategoryLedger,
    onUpdateAccountMeta,
    openInlineAdd,
    plan,
    setInlineAddTarget,
    setNewAmount,
    setNewCategory,
    setNewLabel,
    setNewSubCategory,
    setSubView,
    subCategoriesMap,
  } = ctx;

  const [selectedAccount, setSelectedAccount] = useState<string>('ALL');
  const [bucketFilter, setBucketFilter] = useState<BucketFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const isAll = selectedAccount === 'ALL';

  // Ensure selectedAccount falls back cleanly to ALL if an account's buckets are all moved/removed
  const activeGroup = useMemo(
    () => (isAll ? undefined : envelopesByAccount.find((g) => g.accountName === selectedAccount)),
    [isAll, envelopesByAccount, selectedAccount]
  );

  const effectiveIsAll = isAll || !activeGroup;

  const allMetrics = useMemo(() => {
    let carry = 0;
    let added = 0;
    let spent = 0;
    let reservedNet = 0;
    let totalBuckets = 0;
    let overCount = 0;
    let totalBal = 0;
    let resetAccCount = 0;
    let rollAccCount = 0;

    for (const g of envelopesByAccount) {
      totalBal += g.actualBalance;
      if (g.defaultRollover) rollAccCount += 1;
      else resetAccCount += 1;
      for (const it of g.items) {
        totalBuckets += 1;
        carry += it.carryIn;
        added += it.amount;
        spent += it.spent;
        reservedNet += it.carryIn + it.amount - it.spent;
        if (it.remaining < 0) overCount += 1;
      }
    }
    return { carry, added, spent, reservedNet, totalBuckets, overCount, totalBal, resetAccCount, rollAccCount };
  }, [envelopesByAccount]);

  const scopedItems = useMemo(() => {
    if (effectiveIsAll) {
      return envelopesByAccount.flatMap((g) =>
        g.items.map((item) => ({ ...item, accountName: g.accountName, accountDefaultRollover: g.defaultRollover }))
      );
    }
    return activeGroup.items.map((item) => ({
      ...item,
      accountName: activeGroup.accountName,
      accountDefaultRollover: activeGroup.defaultRollover,
    }));
  }, [effectiveIsAll, envelopesByAccount, activeGroup]);

  const filterCounts = useMemo(() => {
    let over = 0;
    let roll = 0;
    let reset = 0;
    let override = 0;
    for (const it of scopedItems) {
      if (it.remaining < 0) over += 1;
      if (it.effectiveRollover) roll += 1;
      else reset += 1;
      if (it.rollover !== undefined) override += 1;
    }
    return { all: scopedItems.length, over, roll, reset, override };
  }, [scopedItems]);

  const visibleItems = useMemo(() => {
    if (bucketFilter === 'over') return scopedItems.filter((it) => it.remaining < 0);
    if (bucketFilter === 'roll') return scopedItems.filter((it) => it.effectiveRollover);
    if (bucketFilter === 'reset') return scopedItems.filter((it) => !it.effectiveRollover);
    if (bucketFilter === 'override') return scopedItems.filter((it) => it.rollover !== undefined);
    return scopedItems;
  }, [scopedItems, bucketFilter]);

  const scopedBalance = effectiveIsAll ? allMetrics.totalBal : activeGroup.actualBalance;
  const scopedReserved = effectiveIsAll
    ? scopedItems.reduce((s, it) => s + Math.max(0, it.remaining), 0)
    : activeGroup.totalRemaining;
  const scopedBuffer = effectiveIsAll
    ? Math.round((allMetrics.totalBal - scopedReserved) * 100) / 100
    : activeGroup.buffer;

  const excludedCarry = effectiveIsAll ? 0 : activeGroup.excludedCarryIn;
  const excludedStart = effectiveIsAll ? 0 : activeGroup.excludedStartingBalance;
  const excludedTotal = excludedCarry + excludedStart;
  const activeOverrideCount = effectiveIsAll ? 0 : activeGroup.overrideCount;

  const targetAddAccount = effectiveIsAll
    ? envelopesByAccount[0]?.accountName || plan.hubAccount || accounts[0]?.name || ''
    : activeGroup.accountName;

  const isAddingHere =
    (inlineAddTarget?.kind === 'transfer' && inlineAddTarget.account === targetAddAccount) ||
    (inlineAddTarget?.kind === 'stay' && targetAddAccount === plan.hubAccount);

  const activeBadge = !effectiveIsAll
    ? getAccountBadge(activeGroup.accountName, 'w-4 h-4', customAccountIcons)
    : null;

  return (
    <div className="space-y-4">
      {/* Top 4-Tile Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="rounded-2xl bg-orbit-card border border-white/8 px-3.5 py-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Prev Accumulated
          </span>
          <strong className="block text-base sm:text-lg font-extrabold font-mono-num text-white mt-0.5">
            {formatINR(allMetrics.carry)}
          </strong>
          <span className="block text-[11px] text-slate-400">Carry-in + start bal</span>
        </div>

        <div className="rounded-2xl bg-orbit-card border border-white/8 px-3.5 py-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Payday Add (All)
          </span>
          <strong className="block text-base sm:text-lg font-extrabold font-mono-num text-white mt-0.5">
            {formatINR(allMetrics.added)}
          </strong>
          <span className="block text-[11px] font-mono-num text-slate-400">
            {allMetrics.totalBuckets} bucket{allMetrics.totalBuckets === 1 ? '' : 's'}
          </span>
        </div>

        <div className="rounded-2xl bg-orbit-card border border-white/8 px-3.5 py-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Spent This Month
          </span>
          <strong className="block text-base sm:text-lg font-extrabold font-mono-num text-white mt-0.5">
            {formatINR(allMetrics.spent)}
          </strong>
          <span className="block text-[11px] text-slate-400">Live ledger</span>
        </div>

        <div className="rounded-2xl bg-orbit-card border border-white/8 px-3.5 py-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Total Reserved Left
          </span>
          <strong
            className={`block text-base sm:text-lg font-extrabold font-mono-num mt-0.5 ${
              allMetrics.reservedNet < 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {formatINR(allMetrics.reservedNet)}
          </strong>
          <span className="block text-[11px] font-mono-num text-slate-400">
            {envelopesByAccount.length} account{envelopesByAccount.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {envelopesByAccount.length === 0 ? (
        <div className="rounded-2xl bg-orbit-card border border-dashed border-white/10 p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-white">No Account Buckets Set Up Yet</p>
          <p className="text-xs text-slate-400">
            Open the Payday Runbook or add a bucket below to assign categories like Internet, Sewage, Current Bill, or Daily Spends to your bank accounts.
          </p>
          <button
            type="button"
            onClick={() => setSubView('split')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/35 text-xs font-semibold text-indigo-300 transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" /> Open Payday Runbook
          </button>
        </div>
      ) : (
        /* Master-Detail Split: Left Details, Right Sticky Accounts · Rollover Rail */
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_334px] gap-4 items-start">
          {/* LEFT: Selected Account Bucket Details */}
          <section className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3.5 order-2 xl:order-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/8">
              <div className="flex items-center gap-2.5 min-w-0">
                {effectiveIsAll ? (
                  <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4" />
                  </span>
                ) : (
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: activeBadge?.bg, color: activeBadge?.color }}
                  >
                    {activeBadge?.icon}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-[15px] font-bold text-white truncate">
                      {effectiveIsAll ? 'All Accounts' : activeGroup.accountName}
                    </h3>
                    {!effectiveIsAll && (
                      <span
                        className={`text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 ${
                          activeGroup.defaultRollover
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {activeGroup.defaultRollover ? 'Rollover On' : 'Resets Monthly'}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {effectiveIsAll
                      ? `${scopedItems.length} bucket${scopedItems.length === 1 ? '' : 's'} across ${envelopesByAccount.length} account${envelopesByAccount.length === 1 ? '' : 's'}`
                      : `${scopedItems.length} bucket${scopedItems.length === 1 ? '' : 's'} · change policy in Accounts list`}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                  {effectiveIsAll ? 'Combined' : 'Actual Balance'}
                </span>
                <strong className="text-base font-extrabold font-mono-num text-white">
                  {formatINR(scopedBalance)}
                </strong>
              </div>
            </div>

            {/* Slim excluded-carry / custom-override banner (only shown when relevant) */}
            {!effectiveIsAll && (activeOverrideCount > 0 || excludedTotal > 0) && (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border text-[11px] ${
                  excludedTotal > 0 && activeOverrideCount === 0
                    ? 'bg-amber-500/10 border-amber-500/25 text-amber-300'
                    : 'bg-indigo-500/10 border-indigo-500/25 text-indigo-300'
                }`}
              >
                <span className="font-mono-num">
                  {excludedTotal > 0 && (
                    <>
                      <strong className="text-white">{formatINR(excludedTotal)}</strong> excluded
                      {excludedStart > 0
                        ? ` (${formatINR(excludedCarry)} carry-in + ${formatINR(excludedStart)} start bal)`
                        : ' (old carry-in)'}
                      .{' '}
                    </>
                  )}
                  {activeOverrideCount > 0 && (
                    <>
                      <strong className="text-white">{activeOverrideCount}</strong> bucket
                      {activeOverrideCount === 1 ? ' has' : 's have'} custom override
                      {activeOverrideCount === 1 ? '' : 's'}.
                    </>
                  )}
                </span>
                {activeOverrideCount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleClearAccountRolloverOverrides(activeGroup.accountName)}
                    className="px-2.5 py-1 rounded-lg bg-orbit-card hover:bg-white/10 border border-white/10 text-[10.5px] font-bold text-white transition cursor-pointer shrink-0"
                  >
                    Reset all to follow account
                  </button>
                )}
              </div>
            )}

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `All (${filterCounts.all})` },
                    { id: 'over', label: `Over (${filterCounts.over})` },
                    { id: 'roll', label: `Rollover (${filterCounts.roll})` },
                    { id: 'reset', label: `Resets (${filterCounts.reset})` },
                    { id: 'override', label: `Custom Override (${filterCounts.override})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setBucketFilter(f.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                      bucketFilter === f.id
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
                        : 'bg-orbit-bg border-white/8 text-slate-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSubView('split')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 text-[11px] font-semibold text-indigo-300 transition cursor-pointer"
              >
                <Send className="w-3 h-3" /> Open Payday Runbook
              </button>
            </div>

            {/* Calm Progressive-Disclosure List */}
            {visibleItems.length === 0 ? (
              <div className="rounded-xl bg-orbit-bg border border-white/8 px-4 py-6 text-center">
                <p className="text-xs text-slate-400">No buckets match this filter.</p>
              </div>
            ) : (
              <div className="rounded-xl border border-white/8 overflow-hidden bg-orbit-bg">
                <div className="hidden md:grid md:grid-cols-[minmax(185px,1.5fr)_minmax(96px,0.9fr)_128px_112px_28px] items-center gap-3 px-3.5 py-2 bg-orbit-card border-b border-white/8 text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                  <span>Bucket</span>
                  <span>Usage</span>
                  <span className="text-right">Spent / Pool</span>
                  <span className="text-right">Balance</span>
                  <span />
                </div>

                <div className="divide-y divide-white/8">
                  {visibleItems.map((item) => {
                    const isAccumulating = item.effectiveRollover;
                    const isCustom = item.rollover !== undefined;
                    const carry = item.carryIn;
                    const pool = carry + item.amount;
                    const over = item.remaining < 0;
                    const pct = pool > 0 ? Math.min(100, Math.round((item.spent / pool) * 100)) : 0;
                    const isOpen = expandedId === item.id;
                    const iconStyle = getCategoryIcon(
                      item.category,
                      'expense',
                      'w-3.5 h-3.5',
                      customCategoryIcons
                    );
                    const modeLabel = isCustom
                      ? item.rollover
                        ? 'Always Rollover'
                        : 'Always Reset'
                      : isAccumulating
                      ? 'Rollover'
                      : 'Resets';
                    const ignoredTotal = item.excludedCarryIn + item.excludedStartingBalance;
                    const subMeta = [
                      effectiveIsAll ? item.accountName.split(' ')[0] : null,
                      isCustom ? 'Override' : `Follows account (${modeLabel})`,
                      carry > 0
                        ? `+${formatINR(carry, true)}${item.startingBalance ? ' incl. start' : ''}`
                        : null,
                      !isAccumulating && item.excludedStartingBalance > 0 ? 'start ignored' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <div
                        key={item.id}
                        className={`${over ? 'shadow-[inset_3px_0_0_#f43f5e] bg-rose-500/[0.04]' : ''} ${
                          isOpen ? 'bg-emerald-500/[0.05]' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedId((prev) => (prev === item.id ? null : item.id))}
                          className="w-full grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(185px,1.5fr)_minmax(96px,0.9fr)_128px_112px_28px] items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-white/5 cursor-pointer"
                        >
                          {/* Bucket Name & Subtitle */}
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}
                            >
                              {iconStyle.icon}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <span className="text-[12.5px] font-bold text-white truncate">
                                  {item.label}
                                </span>
                                {isCustom && (
                                  <span
                                    className={`text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 ${
                                      item.rollover
                                        ? 'bg-indigo-500/15 text-indigo-300'
                                        : 'bg-amber-500/15 text-amber-300'
                                    }`}
                                  >
                                    {modeLabel}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-mono-num text-slate-400 truncate">
                                {subMeta}
                              </div>
                            </div>
                          </div>

                          {/* Usage Bar (Desktop) */}
                          <div className="hidden md:flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full bg-white/8 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  over
                                    ? 'bg-rose-500'
                                    : item.spent === 0
                                    ? 'bg-slate-400/35'
                                    : 'bg-emerald-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-[9.5px] font-mono-num text-slate-400 w-8 text-right shrink-0">
                              {pct}%
                            </span>
                          </div>

                          {/* Spent / Pool (Desktop) */}
                          <div className="hidden md:block text-right text-[11px] font-mono-num text-slate-400">
                            <strong className="text-white">{formatINR(item.spent, true)}</strong> /{' '}
                            {formatINR(pool, true)}
                          </div>

                          {/* Balance */}
                          <div className="text-right font-mono-num shrink-0">
                            <div
                              className={`text-[12.5px] font-extrabold ${
                                over ? 'text-rose-400' : 'text-emerald-400'
                              }`}
                            >
                              {formatINR(item.remaining, true)}
                            </div>
                            <div
                              className={`text-[9px] font-bold uppercase tracking-wider ${
                                over ? 'text-rose-400' : 'text-slate-400'
                              }`}
                            >
                              {over ? 'Over' : 'Left'}
                            </div>
                          </div>

                          {/* Toggle Icon (Desktop) */}
                          <span className="hidden md:flex justify-center text-slate-400">
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <Edit3 className="w-3.5 h-3.5" />
                            )}
                          </span>
                        </button>

                        {/* Single-Row Progressive Disclosure Edit Tray */}
                        {isOpen && (
                          <div className="px-3.5 py-3 bg-orbit-card border-t border-dashed border-white/10 flex flex-wrap items-end justify-between gap-3">
                            <div className="flex flex-wrap items-end gap-2.5 w-full md:w-auto">
                              <div className="w-full sm:w-auto">
                                <span className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                  Rollover Behavior for This Bucket
                                </span>
                                <div className="grid grid-cols-1 sm:inline-flex gap-1 p-1 rounded-xl bg-orbit-bg border border-white/8">
                                  <button
                                    type="button"
                                    onClick={() => handleSetBucketRollover(item.id, undefined)}
                                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-left sm:text-center transition cursor-pointer ${
                                      item.rollover === undefined
                                        ? 'bg-indigo-500/20 text-indigo-300'
                                        : 'text-slate-400 hover:text-white'
                                    }`}
                                  >
                                    Follow Account ({item.accountDefaultRollover ? 'Rollover' : 'Resets'})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSetBucketRollover(item.id, true)}
                                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-left sm:text-center transition cursor-pointer ${
                                      item.rollover === true
                                        ? 'bg-emerald-500/20 text-emerald-400'
                                        : 'text-slate-400 hover:text-white'
                                    }`}
                                  >
                                    Always Rollover
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSetBucketRollover(item.id, false)}
                                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-left sm:text-center transition cursor-pointer ${
                                      item.rollover === false
                                        ? 'bg-amber-500/20 text-amber-300'
                                        : 'text-slate-400 hover:text-white'
                                    }`}
                                  >
                                    Always Reset
                                  </button>
                                </div>
                              </div>

                              <div>
                                <span className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                  Carry-In + Start Bal
                                </span>
                                <div className="h-8 flex items-center text-xs font-mono-num font-bold text-indigo-300">
                                  {carry > 0
                                    ? `${formatINR(carry)}${item.startingBalance ? ` (${formatINR(item.startingBalance)} start)` : ''}`
                                    : `${getCurrencySymbol()}0${ignoredTotal > 0 ? ` (${formatINR(ignoredTotal)} ignored)` : ''}`}
                                </div>
                              </div>

                              <div>
                                <label className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                  Monthly Add ({getCurrencySymbol()})
                                </label>
                                <input
                                  type="number"
                                  step="100"
                                  value={item.amount}
                                  onChange={(e) =>
                                    handleEnvelopeAmountChange(
                                      item.id,
                                      parseFloat(e.target.value) || 0
                                    )
                                  }
                                  className="h-8 w-24 px-2 rounded-lg bg-orbit-bg border border-white/10 text-right font-mono-num text-xs font-semibold text-white focus:border-emerald-500 focus:outline-none"
                                />
                              </div>

                              <div>
                                <label className="block text-[9.5px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                  Bank Account
                                </label>
                                <select
                                  value={item.account}
                                  onChange={(e) =>
                                    handleMoveEnvelopeToAccount(item.id, e.target.value)
                                  }
                                  className="h-8 px-2 rounded-lg bg-orbit-bg border border-white/10 text-xs font-semibold text-white focus:border-emerald-500 focus:outline-none max-w-[170px]"
                                >
                                  {accounts.map((a) => (
                                    <option key={a.name} value={a.name} className="bg-orbit-card">
                                      {a.name}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  onOpenCategoryLedger(item.accountName, item.category)
                                }
                                className="h-8 inline-flex items-center gap-1 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/8 text-[11px] font-semibold text-slate-200 transition cursor-pointer"
                              >
                                <ExternalLink className="w-3 h-3" /> Ledger
                              </button>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  handleDeleteEnvelope(item.id);
                                  setExpandedId(null);
                                }}
                                className="h-8 inline-flex items-center gap-1 px-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-[11px] font-bold text-rose-400 transition cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" /> Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setExpandedId(null)}
                                className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold transition cursor-pointer"
                              >
                                Done
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Footer Totals + Add Category Bucket */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
              <span className="text-slate-400">
                Total Reserved: <strong className="text-white">{formatINR(scopedReserved)}</strong>
              </span>
              <span className={`font-bold ${scopedBuffer >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {scopedBuffer >= 0
                  ? `Unassigned Free Cash: +${formatINR(scopedBuffer)}`
                  : `Short vs Buckets: ${formatINR(scopedBuffer)}`}
              </span>
            </div>

            {isAddingHere ? (
              <form
                onSubmit={handleAddEnvelope}
                className="rounded-xl bg-orbit-bg border border-emerald-500/35 p-3 space-y-2"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Budget name"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="number"
                    required
                    min="0"
                    step="100"
                    placeholder={`${getCurrencySymbol()} Amount`}
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={newCategory}
                    onChange={(e) => {
                      setNewCategory(e.target.value);
                      setNewSubCategory('');
                    }}
                    className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c} className="bg-orbit-card">
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newSubCategory}
                    onChange={(e) => setNewSubCategory(e.target.value)}
                    className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                  >
                    <option value="" className="bg-orbit-card">
                      All {newCategory}
                    </option>
                    {(subCategoriesMap[newCategory] || []).map((sub) => (
                      <option key={sub} value={sub} className="bg-orbit-card">
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setInlineAddTarget(null)}
                    className="px-2.5 py-1 rounded-lg bg-white/5 text-[11px] text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-[11px] cursor-pointer"
                  >
                    Add Bucket
                  </button>
                </div>
              </form>
            ) : (
              targetAddAccount && (
                <button
                  type="button"
                  onClick={() =>
                    openInlineAdd(
                      targetAddAccount === plan.hubAccount
                        ? { kind: 'stay' }
                        : { kind: 'transfer', account: targetAddAccount }
                    )
                  }
                  className="w-full py-2 rounded-xl border border-dashed border-white/12 hover:border-emerald-500/40 text-[11.5px] font-semibold text-slate-400 hover:text-emerald-400 flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Category Bucket to {targetAddAccount}
                </button>
              )
            )}
          </section>

          {/* RIGHT: Sticky Accounts · Rollover Rail (top on mobile) */}
          <aside
            aria-label="Accounts"
            className="rounded-2xl bg-orbit-card border border-white/8 p-3 space-y-2 order-1 xl:order-2 xl:sticky xl:top-20"
          >
            <div className="flex items-center justify-between px-1 text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400">
              <span>Accounts · Rollover</span>
              <span className="font-mono-num">{envelopesByAccount.length + 1} views</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedAccount('ALL');
                setExpandedId(null);
              }}
              className={`w-full text-left rounded-xl border px-3 py-2.5 space-y-1 transition cursor-pointer ${
                effectiveIsAll
                  ? 'bg-emerald-500/15 border-emerald-500/50'
                  : 'bg-orbit-bg border-white/8 hover:border-white/15'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <strong className="text-xs font-bold text-white inline-flex items-center gap-1.5 truncate">
                  <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  All Accounts
                </strong>
                <strong className="text-xs font-extrabold font-mono-num text-white shrink-0">
                  {formatINR(allMetrics.totalBal, true)}
                </strong>
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400">
                <span>
                  {allMetrics.totalBuckets} bkt{allMetrics.totalBuckets === 1 ? '' : 's'} ·{' '}
                  {allMetrics.resetAccCount} reset · {allMetrics.rollAccCount} rollover
                </span>
                {allMetrics.overCount > 0 && (
                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 shrink-0">
                    {allMetrics.overCount} over
                  </span>
                )}
              </div>
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2">
              {envelopesByAccount.map((group) => {
                const badge = getAccountBadge(group.accountName, 'w-3 h-3', customAccountIcons);
                const overCnt = group.items.filter((it) => it.remaining < 0).length;
                const active = !effectiveIsAll && selectedAccount === group.accountName;
                const isShort = group.buffer < 0;
                return (
                  <div
                    key={group.accountName}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSelectedAccount(group.accountName);
                      setExpandedId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedAccount(group.accountName);
                        setExpandedId(null);
                      }
                    }}
                    className={`w-full text-left rounded-xl border px-3 py-2.5 space-y-2 transition cursor-pointer ${
                      active
                        ? 'bg-emerald-500/15 border-emerald-500/50'
                        : 'bg-orbit-bg border-white/8 hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-xs font-bold text-white inline-flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-5 h-5 rounded-md flex items-center justify-center shrink-0"
                          style={{ backgroundColor: badge.bg, color: badge.color }}
                        >
                          {badge.icon}
                        </span>
                        <span className="truncate">{group.accountName}</span>
                      </strong>
                      <strong className="text-xs font-extrabold font-mono-num text-white shrink-0">
                        {formatINR(group.actualBalance, true)}
                      </strong>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/6">
                      <div className="flex items-center gap-1.5 min-w-0 text-[10px] font-mono-num text-slate-400">
                        <span className="whitespace-nowrap">
                          {group.items.length} bkt{group.items.length === 1 ? '' : 's'}
                          {group.overrideCount > 0 ? ` · ${group.overrideCount} ovr` : ''}
                        </span>
                        {isShort ? (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 whitespace-nowrap shrink-0">
                            Short {formatINR(group.buffer, true)}
                          </span>
                        ) : overCnt > 0 ? (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 whitespace-nowrap shrink-0">
                            {overCnt} over
                          </span>
                        ) : (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 shrink-0">
                            OK
                          </span>
                        )}
                      </div>

                      {onUpdateAccountMeta && (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={group.defaultRollover}
                          aria-label={`Rollover for ${group.accountName}`}
                          title={
                            group.defaultRollover
                              ? 'Rollover ON — click to reset monthly'
                              : 'Resets monthly — click to enable rollover'
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateAccountMeta(group.accountName, {
                              defaultRollover: !group.defaultRollover,
                            });
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-full border pl-1 pr-2 py-0.5 min-h-[26px] text-[9.5px] font-extrabold uppercase tracking-wider transition cursor-pointer shrink-0 ${
                            group.defaultRollover
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                              : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                          }`}
                        >
                          <span
                            className={`w-6 h-3.5 rounded-full relative transition-colors ${
                              group.defaultRollover ? 'bg-emerald-500' : 'bg-amber-500/60'
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 left-0.5 w-2.5 h-2.5 rounded-full bg-white shadow transition-transform ${
                                group.defaultRollover ? 'translate-x-2.5' : 'translate-x-0'
                              }`}
                            />
                          </span>
                          <span>{group.defaultRollover ? 'Rollover' : 'Reset'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
