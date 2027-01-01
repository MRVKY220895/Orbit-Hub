import React from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { Plus, Edit3, Check, ArrowRight, X, Scale, Layers, ChevronDown, ChevronRight, CreditCard, Calendar } from 'lucide-react';
import { computeCreditCardStats, isCreditCardAccount } from '../../creditCardEngine';
import { computeAccountAllocationSummary, shouldShowDailyAllowance } from '../../bucketAllocation';
import { formatINR } from '../../store';
import type { ComputedAccount } from '../../store';
import { getAccountBadge, getCategoryIcon } from '../../icons';
import { AccountMetaEditor } from './AccountMetaEditor';
import { ExcessAllocationPanel } from './ExcessAllocationPanel';
import type { AccountsViewController } from './useAccountsView';
import { LinkedEmisStrip } from './LinkedEmisStrip';

export const AccountsCardsView: React.FC<{ ctx: AccountsViewController }> = ({ ctx }) => {
  const { accountDraft, accountEditError, accountInsights, accounts, activeMonth, actualBalInput, addingBucketForAccount, bucketAmount, bucketCategory, bucketCycleMonths, bucketEditDraft, bucketLabel, bucketStartingBalance, bucketSubCategory, categories, customAccountIcons, customCategoryIcons, editingAccountAcc, editingBucketId, editingNoteAcc, filteredAccounts, handleAllocateExcessToBuckets, handleApplyReconcile, handleCoverOverdrawnPriorPool, handleCreateBucket, handleDeleteBucket, handleDeleteEmpty, liabilities, microChartMode, noteInput, onCustomizeAccountIcon, onDeleteEmptyAccount, onOpenCategoryLedger, onPayLoanEmi, onSelectAccount, onUpdateAccountMeta, onUpdateAccountNote, reconcilingAcc, saveEditAccount, saveEditBucket, selectedBentoAcc, setAccountDraft, setActualBalInput, setAddingBucketForAccount, setBucketAmount, setBucketCategory, setBucketCycleMonths, setBucketEditDraft, setBucketLabel, setBucketStartingBalance, setBucketSubCategory, setEditingAccountAcc, setEditingBucketId, setEditingNoteAcc, setNoteInput, setPayingCard, setReconcilingAcc, setSelectedBentoAcc, setTileBucketOverrides, showTileBucketsGlobal, startEditAccount, startEditBucket, subCategoriesMap, tileBucketOverrides, viewMode } = ctx;
        const renderAccountDetailCard = (acc: ComputedAccount, onCollapse?: () => void) => {
          const isReconciling = reconcilingAcc === acc.name;
          const isEditingNote = editingNoteAcc === acc.name;
          const isCard = isCreditCardAccount(acc);
          const ccStats = isCard ? computeCreditCardStats(acc) : null;
          const isEditingAccount = editingAccountAcc === acc.name;
          const badge = isCard && !customAccountIcons?.[acc.name]
            ? { icon: <CreditCard className="w-4 h-4" />, code: 'CARD', color: '#06B6D4', bg: 'rgba(6, 182, 212, 0.16)' }
            : getAccountBadge(acc.name, 'w-4 h-4', customAccountIcons);
          const reserved = accountInsights.reserved.get(acc.name) || 0;
          const ccHold = isCard ? 0 : accountInsights.ccHolds.holdByBank.get(acc.name) || 0;
          const totalReserved = Math.round((reserved + ccHold) * 100) / 100;
          const buckets = accountInsights.bucketsByAcc.get(acc.name) || [];
          const allocSummary = computeAccountAllocationSummary(acc.balance, buckets, ccHold);
          const freeBuffer = Math.round((acc.balance - totalReserved) * 100) / 100;
          const reservedPct = acc.balance > 0 ? Math.min(100, (reserved / acc.balance) * 100) : 0;
          const mf = accountInsights.monthFlow.get(acc.name) || { in: 0, out: 0 };
          const recent = accountInsights.lastTxn.get(acc.name);

          return (
            <div
              key={acc.name}
              className="rounded-2xl bg-orbit-card border border-white/8 p-5 flex flex-col justify-between gap-4 hover:border-white/15 transition"
            >
              {/* ZONE 1: Clean Identity + Hero Balance + Allocation Strip */}
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onCustomizeAccountIcon(acc.name)}
                      title="Change account icon"
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 hover:scale-105 transition"
                      style={{ backgroundColor: badge.bg, color: badge.color }}
                    >
                      {badge.icon}
                    </button>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-white truncate">{acc.name}</h3>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        <span className="uppercase tracking-wider text-[10px] font-semibold" style={{ color: badge.color }}>
                          {isCard ? `${acc.network || 'Credit Card'}${acc.last4 ? ` •••• ${acc.last4}` : ''}` : acc.group}
                        </span>
                        <span>·</span>
                        <span>{acc.txCount} txns</span>
                        {recent && (
                          <>
                            <span>·</span>
                            <span className="truncate">Last: {recent.category}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {onUpdateAccountMeta && (
                      <button
                        type="button"
                        onClick={() => (isEditingAccount ? setEditingAccountAcc(null) : startEditAccount(acc))}
                        title="Edit account type (move Bank / Emergency / Cash / Card / Loan)"
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                          isEditingAccount
                            ? 'bg-cyan-500/20 text-cyan-300'
                            : 'bg-white/5 hover:bg-white/10 text-slate-300 hover:text-cyan-300'
                        }`}
                      >
                        <Edit3 className="w-3.5 h-3.5" /> {isEditingAccount ? 'Close' : 'Edit Type'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectAccount(acc.name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-emerald-500/15 text-[11px] font-semibold text-slate-300 hover:text-emerald-400 transition"
                    >
                      Ledger <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    {onCollapse && (
                      <button
                        type="button"
                        onClick={onCollapse}
                        title="Fold card back"
                        className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                  {/* Hero Balance + Monthly Flow Pill (or Credit Card Statement Dashboard) */}
                  {isCard && ccStats ? (
                    <div className="p-3.5 rounded-xl bg-orbit-bg border border-cyan-500/20 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span className="block text-[10px] uppercase tracking-wider text-cyan-400 font-semibold">
                            {ccStats.used > 0 ? 'Outstanding Due' : ccStats.surplus > 0 ? 'Credit Surplus' : 'Card Balance'}
                          </span>
                          <div
                            className={`text-2xl font-extrabold font-mono-num tracking-tight ${
                              ccStats.used > 0 ? 'text-rose-400' : ccStats.surplus > 0 ? 'text-cyan-300' : 'text-emerald-400'
                            }`}
                          >
                            {ccStats.used > 0 ? formatINR(acc.balance) : ccStats.surplus > 0 ? `+${formatINR(ccStats.surplus)}` : `${getCurrencySymbol()}0 Clear`}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPayingCard(acc)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition shadow-lg shadow-emerald-500/15"
                          >
                            <CreditCard className="w-3.5 h-3.5" /> Pay Bill
                          </button>
                          {onUpdateAccountMeta && (
                            <button
                              type="button"
                              onClick={() => (isEditingAccount ? setEditingAccountAcc(null) : startEditAccount(acc))}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold transition"
                            >
                              <Edit3 className="w-3 h-3" /> {isEditingAccount ? 'Cancel' : 'Edit Rules'}
                            </button>
                          )}
                        </div>
                      </div>

                      {ccStats.limit > 0 ? (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
                            <span className="text-slate-400">
                              Used <strong className="text-white">{formatINR(ccStats.used, true)}</strong> / {formatINR(ccStats.limit, true)}
                            </span>
                            <span className="flex items-center gap-1.5">
                              {ccStats.isOverLimit && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 text-[10px] font-sans font-bold">
                                  Over Limit!
                                </span>
                              )}
                              <span
                                className={`font-bold ${
                                  ccStats.health === 'healthy'
                                    ? 'text-emerald-400'
                                    : ccStats.health === 'moderate'
                                    ? 'text-amber-400'
                                    : 'text-rose-400'
                                }`}
                              >
                                {ccStats.utilizationPct}% used
                              </span>
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-white/8 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                ccStats.health === 'healthy'
                                  ? 'bg-emerald-400'
                                  : ccStats.health === 'moderate'
                                  ? 'bg-amber-400'
                                  : 'bg-rose-500'
                              }`}
                              style={{ width: `${Math.min(100, ccStats.utilizationPct)}%` }}
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                            <span>
                              Available: <strong className="font-mono-num text-emerald-400">{formatINR(ccStats.available)}</strong>
                            </span>
                            {(ccStats.nextStatementDate || ccStats.nextDueDate) && (
                              <span className="inline-flex items-center gap-2 font-mono-num text-[10px]">
                                <Calendar className="w-3 h-3 text-cyan-400 shrink-0" />
                                {ccStats.nextStatementDate && <span>Stmt: {acc.statementDay}th</span>}
                                {ccStats.nextDueDate && (
                                  <span
                                    className={
                                      ccStats.daysUntilDue !== undefined && ccStats.daysUntilDue <= 5 && ccStats.used > 0
                                        ? 'px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 font-semibold'
                                        : 'text-slate-300'
                                    }
                                  >
                                    Due: {acc.dueDay}th{ccStats.daysUntilDue !== undefined ? ` (${ccStats.daysUntilDue === 0 ? 'Today' : `${ccStats.daysUntilDue}d`})` : ''}
                                  </span>
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
                          No credit limit set yet. Click <strong>Edit Rules</strong> to add your limit, bill date &amp; due date.
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/6 text-[10px] text-slate-400">
                        <span>Spending drives balance negative · Bill pay (Transfer) nullifies to {getCurrencySymbol()}0</span>
                        {(mf.in > 0 || mf.out > 0) && (
                          <div className="flex items-center gap-1.5 font-mono-num">
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400">
                              +{formatINR(mf.in, true)}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400">
                              -{formatINR(mf.out, true)}
                            </span>
                          </div>
                        )}
                      </div>

                      {isEditingAccount && (
                        <AccountMetaEditor
                          accountName={acc.name}
                          draft={accountDraft}
                          error={accountEditError}
                          canDelete={Boolean(onDeleteEmptyAccount && acc.txCount === 0)}
                          onDelete={() => handleDeleteEmpty(acc.name)}
                          onChange={(fn) => setAccountDraft(fn)}
                          onSave={() => saveEditAccount(acc.name)}
                          onCancel={() => setEditingAccountAcc(null)}
                        />
                      )}
                    </div>
                  ) : (
                  <div className="p-3.5 rounded-xl bg-orbit-bg border border-white/6 space-y-2.5">
                    {isEditingAccount && (
                      <AccountMetaEditor
                        accountName={acc.name}
                        draft={accountDraft}
                        error={accountEditError}
                        canDelete={Boolean(onDeleteEmptyAccount && acc.txCount === 0)}
                        onDelete={() => handleDeleteEmpty(acc.name)}
                        onChange={(fn) => setAccountDraft(fn)}
                        onSave={() => saveEditAccount(acc.name)}
                        onCancel={() => setEditingAccountAcc(null)}
                      />
                    )}
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-slate-500">Live Bank Balance</span>
                        <div className={`text-2xl font-extrabold font-mono-num tracking-tight ${acc.balance >= 0 ? 'text-white' : 'text-rose-400'}`}>
                          {formatINR(acc.balance)}
                        </div>
                      </div>
                      {(mf.in > 0 || mf.out > 0) && (
                        <div className="flex items-center gap-2 text-[11px] font-mono-num">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400">
                            +{formatINR(mf.in, true)}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-400">
                            -{formatINR(mf.out, true)}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Account-Level Spent vs Balance Micro-Chart */}
                    {buckets.length > 0 && (() => {
                      const totalBudgeted = buckets.reduce((s, b) => s + Math.max(0, b.allocated + (b.carryIn || 0)), 0);
                      const totalSpent = buckets.reduce((s, b) => s + Math.max(0, b.spent), 0);
                      const totalBalLeft = buckets.reduce((s, b) => s + Math.max(0, b.remaining), 0);
                      const overCount = buckets.filter((b) => b.statusKind === 'over').length;
                      const spentPct = totalBudgeted > 0 ? Math.min(100, Math.round((totalSpent / totalBudgeted) * 100)) : 0;
                      const remainPct = Math.max(0, 100 - spentPct);
                      const spentColorHex =
                        spentPct >= 95 ? '#F43F5E' : spentPct >= 75 ? '#FBBF24' : '#818CF8';
                      const r = 20;
                      const c = 2 * Math.PI * r;
                      const spentDash = (spentPct / 100) * c;
                      return (
                        <div className="space-y-2 pt-2.5 border-t border-white/6">
                          {microChartMode === 'pie' ? (
                            <div className="flex items-center gap-3.5 py-0.5">
                              <div className="relative w-14 h-14 shrink-0">
                                <svg viewBox="0 0 52 52" className="w-14 h-14 -rotate-90">
                                  <circle cx="26" cy="26" r={r} fill="none" stroke="rgba(16,185,129,0.75)" strokeWidth="7" />
                                  <circle
                                    cx="26"
                                    cy="26"
                                    r={r}
                                    fill="none"
                                    stroke={spentColorHex}
                                    strokeWidth="7"
                                    strokeDasharray={`${spentDash} ${c}`}
                                    className="transition-all duration-500"
                                  />
                                </svg>
                                <div className="absolute inset-0 flex items-center justify-center text-[10px] font-mono-num font-bold text-white">
                                  {spentPct}%
                                </div>
                              </div>
                              <div className="flex-1 grid grid-cols-2 gap-1.5 text-[11px] font-mono-num">
                                <div>
                                  <div className="text-[10px] text-slate-400 flex items-center gap-1 font-sans">
                                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: spentColorHex }} />
                                    Spent
                                  </div>
                                  <div className="font-bold text-rose-400">{formatINR(totalSpent, true)}</div>
                                </div>
                                <div>
                                  <div className="text-[10px] text-slate-400 flex items-center gap-1 font-sans">
                                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                    Balance Left
                                  </div>
                                  <div className="font-bold text-emerald-400">{formatINR(totalBalLeft, true)}</div>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <>
                              {/* Dual-color Spent vs Remaining Balance Micro-Bar */}
                              <div className="flex items-center justify-between text-[10px] font-semibold">
                                <span className="flex items-center gap-1.5 text-rose-400">
                                  <span className="w-2 h-2 rounded-full bg-rose-400" />
                                  Spent: {formatINR(totalSpent, true)} ({spentPct}%)
                                </span>
                                <span className="flex items-center gap-1.5 text-emerald-400">
                                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                  Bucket Balance: {formatINR(totalBalLeft, true)}
                                </span>
                              </div>
                              <div className="h-2.5 rounded-full bg-white/8 overflow-hidden flex gap-0.5 p-0.5">
                                <div
                                  className={`h-full rounded-l-full transition-all duration-500 ${
                                    spentPct >= 95 ? 'bg-rose-500' : spentPct >= 75 ? 'bg-amber-400' : 'bg-indigo-400'
                                  }`}
                                  style={{ width: `${spentPct}%` }}
                                  title={`Spent: ${formatINR(totalSpent)} (${spentPct}%)`}
                                />
                                <div
                                  className="h-full rounded-r-full bg-emerald-400/85 transition-all duration-500"
                                  style={{ width: `${remainPct}%` }}
                                  title={`Balance Remaining: ${formatINR(totalBalLeft)} (${remainPct}%)`}
                                />
                              </div>
                            </>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
                            <span className="text-indigo-300 flex flex-wrap items-center gap-1.5">
                              <span>
                                Reserved: <strong>{formatINR(totalReserved)}</strong>
                              </span>
                              {ccHold > 0 && (
                                <span
                                  title="Cash held inside this bank from buckets spent on Credit Cards — released automatically when you pay the card bill."
                                  className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[10px] font-sans font-semibold"
                                >
                                  incl. {formatINR(ccHold, true)} CC Hold
                                </span>
                              )}
                              {overCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 text-[10px] font-sans font-semibold">
                                  {overCount} over budget
                                </span>
                              )}
                            </span>
                            {Math.abs(freeBuffer) > 0.005 && (
                              <span className={freeBuffer > 0 ? 'text-amber-300 font-semibold' : 'text-rose-400 font-semibold'}>
                                {freeBuffer > 0
                                  ? acc.unallocatedPolicy === 'keep_unallocated'
                                    ? `Unallocated Fund: ${formatINR(freeBuffer)}`
                                    : `Unallocated Excess: ${formatINR(freeBuffer)}`
                                  : `Short: ${formatINR(freeBuffer)}`}
                              </span>
                            )}
                          </div>
                          <ExcessAllocationPanel
                            accountName={acc.name}
                            accountBalance={acc.balance}
                            unallocatedPolicy={acc.unallocatedPolicy}
                            unallocatedNote={acc.unallocatedNote}
                            buckets={buckets}
                            summary={allocSummary}
                            onApplyAllocations={handleAllocateExcessToBuckets}
                            onCoverOverdrawnPriorPool={handleCoverOverdrawnPriorPool}
                            onUpdatePolicy={
                              onUpdateAccountMeta
                                ? (policy, note) =>
                                    onUpdateAccountMeta(acc.name, {
                                      unallocatedPolicy: policy,
                                      unallocatedNote: note,
                                    })
                                : undefined
                            }
                          />
                        </div>
                      );
                    })()}
                  </div>
                  )}
                  <LinkedEmisStrip accountName={acc.name} activeMonth={activeMonth} liabilities={liabilities} onPayLoanEmi={onPayLoanEmi} />
                  {/* ZONE 2: Clean, Scannable Category Buckets (Collapsible per card or globally) */}
                  {(() => {
                    const isBucketsVisible =
                      tileBucketOverrides[acc.name] !== undefined
                        ? tileBucketOverrides[acc.name]
                        : showTileBucketsGlobal;
                    return (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() =>
                          setTileBucketOverrides((prev) => ({
                            ...prev,
                            [acc.name]: !isBucketsVisible,
                          }))
                        }
                        className="text-[11px] font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 transition"
                      >
                        {isBucketsVisible ? (
                          <ChevronDown className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                        )}
                        <Layers className="w-3.5 h-3.5 text-indigo-400" />
                        Category Buckets ({buckets.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTileBucketOverrides((prev) => ({ ...prev, [acc.name]: true }));
                          setAddingBucketForAccount(addingBucketForAccount === acc.name ? null : acc.name);
                          setBucketLabel('');
                          setBucketAmount('');
                          setBucketCategory(categories[0] || 'others');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Bucket
                      </button>
                    </div>

                    {isBucketsVisible && addingBucketForAccount === acc.name && (
                      <form
                        onSubmit={handleCreateBucket}
                        className="p-3 rounded-xl bg-orbit-bg border border-emerald-500/35 space-y-2"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            required
                            autoFocus
                            placeholder="e.g. Internet, Sewage, Current"
                            value={bucketLabel}
                            onChange={(e) => setBucketLabel(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                          />
                          <select
                            value={bucketCategory}
                            onChange={(e) => {
                              setBucketCategory(e.target.value);
                              setBucketSubCategory('');
                            }}
                            className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                          >
                            {categories.map((c) => (
                              <option key={c} value={c} className="bg-orbit-card">{c}</option>
                            ))}
                          </select>
                          <select
                            value={bucketSubCategory}
                            onChange={(e) => setBucketSubCategory(e.target.value)}
                            className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                          >
                            <option value="" className="bg-orbit-card">All {bucketCategory}</option>
                            {(subCategoriesMap[bucketCategory] || []).map((sub) => (
                              <option key={sub} value={sub} className="bg-orbit-card">{sub}</option>
                            ))}
                          </select>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                          <input
                            type="number"
                            step="100"
                            placeholder={`Monthly Save ${getCurrencySymbol()}`}
                            value={bucketAmount}
                            onChange={(e) => setBucketAmount(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                          />
                          <input
                            type="number"
                            min="0"
                            step="1"
                            placeholder={`Saved So Far ${getCurrencySymbol()}`}
                            value={bucketStartingBalance}
                            onChange={(e) => setBucketStartingBalance(e.target.value)}
                            title="Prior accumulated pool already sitting in this account before Orbit Hub"
                            className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                          />
                          <select
                            aria-label="Bucket bill cycle"
                            value={bucketCycleMonths}
                            onChange={(e) => setBucketCycleMonths(Number(e.target.value) as 1 | 2 | 3 | 6 | 12)}
                            className="px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                          >
                            <option value={1} className="bg-orbit-card">Monthly (1M)</option>
                            <option value={2} className="bg-orbit-card">Bi-monthly (2M)</option>
                            <option value={3} className="bg-orbit-card">Quarterly (3M)</option>
                            <option value={6} className="bg-orbit-card">Half-Yearly (6M)</option>
                            <option value={12} className="bg-orbit-card">Yearly (12M)</option>
                          </select>
                          <div className="flex items-center gap-1.5 justify-end">
                            <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs">
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setAddingBucketForAccount(null)}
                              className="p-1.5 rounded-lg bg-white/5 text-slate-400"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </form>
                    )}

                    {isBucketsVisible && (buckets.length === 0 ? (
                      <p className="text-[11px] text-slate-500 py-2">
                        No category buckets assigned here yet.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {buckets.map((item) => {
                          const over = item.remaining < 0;
                          const isEditingThis = editingBucketId === item.id && bucketEditDraft;
                          const iconStyle = getCategoryIcon(item.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);

                          if (isEditingThis && bucketEditDraft) {
                            return (
                              <div
                                key={item.id}
                                className="p-3 rounded-xl bg-orbit-bg border border-emerald-500/40 space-y-2"
                              >
                                <div className="grid grid-cols-2 gap-2">
                                  <input
                                    type="text"
                                    value={bucketEditDraft.label}
                                    onChange={(e) => setBucketEditDraft({ ...bucketEditDraft, label: e.target.value })}
                                    className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                                  />
                                  <input
                                    type="number"
                                    step="100"
                                    placeholder={`Payday ${getCurrencySymbol()}`}
                                    value={bucketEditDraft.amount}
                                    onChange={(e) =>
                                      setBucketEditDraft({ ...bucketEditDraft, amount: parseFloat(e.target.value) || 0 })
                                    }
                                    className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                                  />
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                  <select
                                    value={bucketEditDraft.account}
                                    onChange={(e) => setBucketEditDraft({ ...bucketEditDraft, account: e.target.value })}
                                    className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-white focus:outline-none"
                                  >
                                    {accounts.map((a) => (
                                      <option key={a.name} value={a.name} className="bg-orbit-card">{a.name}</option>
                                    ))}
                                  </select>
                                  <select
                                    value={bucketEditDraft.category}
                                    onChange={(e) => setBucketEditDraft({ ...bucketEditDraft, category: e.target.value, subCategory: undefined })}
                                    className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-white focus:outline-none"
                                  >
                                    {categories.map((c) => (
                                      <option key={c} value={c} className="bg-orbit-card">{c}</option>
                                    ))}
                                  </select>
                                  <select
                                    value={bucketEditDraft.subCategory || ''}
                                    onChange={(e) => setBucketEditDraft({ ...bucketEditDraft, subCategory: e.target.value || undefined })}
                                    className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-white focus:outline-none"
                                  >
                                    <option value="" className="bg-orbit-card">All {bucketEditDraft.category}</option>
                                    {(subCategoriesMap[bucketEditDraft.category] || []).map((sub) => (
                                      <option key={sub} value={sub} className="bg-orbit-card">{sub}</option>
                                    ))}
                                  </select>
                                </div>
                                <div className="grid grid-cols-2 gap-2 pt-0.5">
                                  <label className="space-y-0.5">
                                    <span className="text-[9.5px] text-slate-400">{`Saved So Far (${getCurrencySymbol()})`}</span>
                                    <input
                                      type="number"
                                      min="0"
                                      step="1"
                                      placeholder="0"
                                      value={bucketEditDraft.startingBalance ?? ''}
                                      onChange={(e) =>
                                        setBucketEditDraft({
                                          ...bucketEditDraft,
                                          startingBalance: e.target.value ? Math.max(0, parseFloat(e.target.value) || 0) : undefined,
                                        })
                                      }
                                      className="w-full px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[11px] font-mono-num text-white focus:outline-none"
                                    />
                                  </label>
                                  <label className="space-y-0.5">
                                    <span className="text-[9.5px] text-slate-400">Bill Cycle (Sinking Fund)</span>
                                    <select
                                      aria-label="Edit bucket bill cycle"
                                      value={bucketEditDraft.cycleMonths || 1}
                                      onChange={(e) => {
                                        const cm = Number(e.target.value) as 1 | 2 | 3 | 6 | 12;
                                        setBucketEditDraft({
                                          ...bucketEditDraft,
                                          cycleMonths: cm > 1 ? cm : undefined,
                                          rollover: cm > 1 ? true : bucketEditDraft.rollover,
                                        });
                                      }}
                                      className="w-full px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-white focus:outline-none"
                                    >
                                      <option value={1} className="bg-orbit-card">Monthly (1M)</option>
                                      <option value={2} className="bg-orbit-card">Bi-monthly (2M)</option>
                                      <option value={3} className="bg-orbit-card">Quarterly (3M)</option>
                                      <option value={6} className="bg-orbit-card">Half-Yearly (6M)</option>
                                      <option value={12} className="bg-orbit-card">Yearly (12M)</option>
                                    </select>
                                  </label>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                  <select
                                    aria-label="Bucket rollover policy"
                                    value={
                                      bucketEditDraft.rollover === undefined
                                        ? 'follow'
                                        : bucketEditDraft.rollover
                                        ? 'rollover'
                                        : 'reset'
                                    }
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setBucketEditDraft({
                                        ...bucketEditDraft,
                                        rollover: val === 'follow' ? undefined : val === 'rollover',
                                      });
                                    }}
                                    className="px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-[11px] text-slate-200 focus:outline-none cursor-pointer"
                                  >
                                    <option value="follow" className="bg-orbit-card">
                                      Follow Account ({acc.defaultRollover === false ? 'Resets' : 'Rollover'})
                                    </option>
                                    <option value="rollover" className="bg-orbit-card">Always Rollover</option>
                                    <option value="reset" className="bg-orbit-card">Always Reset</option>
                                  </select>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleDeleteBucket(item.id);
                                        setEditingBucketId(null);
                                      }}
                                      className="px-2 py-1 rounded-lg bg-rose-500/15 text-rose-400 text-[11px]"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingBucketId(null)}
                                      className="px-2 py-1 rounded-lg bg-white/5 text-slate-400 text-[11px]"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={saveEditBucket}
                                      className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-[11px]"
                                    >
                                      Save
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          const isSinkingCovered = item.statusKind === 'sinking_covered';
                          const isSavedPool = item.statusKind === 'saved_pool';
                          const isReallyOver = item.statusKind === 'over';
                          const budgetTotal = Math.max(0, item.poolTotal || item.allocated + (item.carryIn || 0));
                          const capDenom = Math.max(budgetTotal, item.cycleMonths > 1 ? item.cycleTarget : 0);
                          const rawPct = capDenom > 0 ? Math.round((item.spent / capDenom) * 100) : item.spent > 0 ? 100 : 0;
                          const clampedSpentPct = Math.min(100, rawPct);
                          const remPct = Math.max(0, 100 - clampedSpentPct);
                          const todayDate = new Date();
                          const daysInMonth = new Date(todayDate.getFullYear(), todayDate.getMonth() + 1, 0).getDate();
                          const daysLeft = Math.max(1, daysInMonth - todayDate.getDate() + 1);
                          const safeDaily = item.remaining > 0 ? Math.floor(item.remaining / daysLeft) : 0;

                          return (
                            <div
                              key={item.id}
                              className={`group/row px-3 py-2.5 rounded-xl bg-orbit-bg border transition space-y-2 ${
                                isReallyOver
                                  ? 'border-rose-500/25 hover:border-rose-500/45'
                                  : isSinkingCovered || isSavedPool
                                  ? 'border-cyan-500/25 hover:border-cyan-400/45'
                                  : 'border-white/5 hover:border-white/15'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                                    {iconStyle.icon}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                      <button
                                        type="button"
                                        onClick={() => onOpenCategoryLedger(acc.name, item.category)}
                                        className="text-xs font-semibold text-white hover:text-emerald-400 transition truncate text-left"
                                      >
                                        {item.label}
                                      </button>
                                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-slate-400 shrink-0 truncate max-w-[140px]">
                                        {item.category}
                                        {item.subCategory ? ` › ${item.subCategory}` : ''}
                                      </span>
                                      {item.cycleMonths > 1 && (
                                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 font-semibold shrink-0">
                                          {item.cycleMonths}M · {formatINR(item.cycleTarget, true)}
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10px] font-mono-num text-slate-400 truncate flex flex-wrap items-center gap-1.5">
                                      <span>
                                        {item.carryIn > 0
                                          ? `Prev ${formatINR(item.carryIn, true)} + ${formatINR(item.allocated, true)} = ${formatINR(budgetTotal, true)}`
                                          : `Budget ${formatINR(item.allocated, true)}${!item.effectiveRollover && item.excludedStartingBalance > 0 ? ' · start ignored' : ''}`}
                                      </span>
                                      <span className={item.spent > 0 ? 'text-slate-300' : 'text-slate-500'}>
                                        {item.spent > 0 ? `Spent ${formatINR(item.spent, true)}` : 'Unspent this month'}
                                      </span>
                                      {item.viaCardSpent > 0 && (
                                        <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[9px] font-sans font-semibold">
                                          {formatINR(item.viaCardSpent, true)} via CC
                                        </span>
                                      )}
                                      {safeDaily > 0 && shouldShowDailyAllowance(item) && (
                                        <span className="text-emerald-400/80 hidden sm:inline">
                                          · {formatINR(safeDaily, true)}/day left ({daysLeft}d)
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2.5 shrink-0">
                                  {microChartMode === 'pie' && (() => {
                                    const br = 11;
                                    const bc = 2 * Math.PI * br;
                                    const bDash = (clampedSpentPct / 100) * bc;
                                    const bColor = isReallyOver ? '#F43F5E' : isSinkingCovered || isSavedPool ? '#22D3EE' : rawPct >= 80 ? '#FBBF24' : '#38BDF8';
                                    return (
                                      <div
                                        className="relative w-7 h-7 shrink-0"
                                        title={`Spent: ${formatINR(item.spent)} (${rawPct}%) · Balance: ${formatINR(item.remaining)}`}
                                      >
                                        <svg viewBox="0 0 28 28" className="w-7 h-7 -rotate-90">
                                          <circle
                                            cx="14"
                                            cy="14"
                                            r={br}
                                            fill="none"
                                            stroke={isReallyOver ? 'rgba(244,63,94,0.2)' : 'rgba(16,185,129,0.75)'}
                                            strokeWidth="4.5"
                                          />
                                          {clampedSpentPct > 0 && (
                                            <circle
                                              cx="14"
                                              cy="14"
                                              r={br}
                                              fill="none"
                                              stroke={bColor}
                                              strokeWidth="4.5"
                                              strokeDasharray={`${bDash} ${bc}`}
                                            />
                                          )}
                                        </svg>
                                      </div>
                                    );
                                  })()}
                                  <div className="text-right">
                                    <div
                                      className={`font-mono-num text-xs font-bold leading-none ${
                                        isReallyOver
                                          ? 'text-rose-400'
                                          : isSinkingCovered || isSavedPool
                                          ? 'text-cyan-300'
                                          : 'text-emerald-400'
                                      }`}
                                    >
                                      {isSinkingCovered
                                        ? `${formatINR(item.cycleTarget - item.spent)} cycle left`
                                        : over
                                        ? `-${formatINR(Math.abs(item.remaining))}`
                                        : formatINR(item.remaining)}
                                    </div>
                                    <div
                                      className={`text-[9px] font-mono-num mt-0.5 ${
                                        isReallyOver ? 'text-rose-400' : isSinkingCovered || isSavedPool ? 'text-cyan-300' : 'text-slate-400'
                                      }`}
                                    >
                                      {isSinkingCovered
                                        ? `${item.cycleMonths}M covered · ${rawPct}%`
                                        : isSavedPool
                                        ? 'From pool · OK'
                                        : isReallyOver
                                        ? `${rawPct}% OVER`
                                        : `${rawPct}% spent`}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => startEditBucket(item)}
                                    title="Edit bucket, cycle, saved pool, move account, or delete"
                                    className="p-1 rounded-lg text-slate-500 hover:text-emerald-400 hover:bg-white/5 transition"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Per-Bucket Spent vs Balance Micro-Chart Bar (shown in Bar mode) */}
                              {microChartMode === 'bar' && (
                                <div className="h-1.5 rounded-full bg-white/6 overflow-hidden flex gap-0.5">
                                  {clampedSpentPct > 0 && (
                                    <div
                                      className={`h-full rounded-l-full transition-all duration-500 ${
                                        isReallyOver
                                          ? 'bg-rose-500'
                                          : isSinkingCovered || isSavedPool
                                          ? 'bg-cyan-400'
                                          : rawPct >= 80
                                            ? 'bg-amber-400'
                                            : 'bg-sky-400'
                                      }`}
                                      style={{ width: `${clampedSpentPct}%` }}
                                      title={`Spent: ${formatINR(item.spent)} (${rawPct}%)`}
                                    />
                                  )}
                                  {!over && remPct > 0 && (
                                    <div
                                      className="h-full rounded-r-full bg-emerald-500/75 transition-all duration-500"
                                      style={{ width: `${remPct}%` }}
                                      title={`Balance: ${formatINR(item.remaining)} (${remPct}%)`}
                                    />
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                    );
                  })()}
                </div>

                <div className="space-y-2 pt-3 border-t border-white/6" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{isCard ? 'Actual Card Due' : 'Actual Bank Balance'}</span>
                    {isReconciling ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          step="0.01"
                          autoFocus
                          placeholder={isCard ? `Due ${getCurrencySymbol()}` : `Real ${getCurrencySymbol()}`}
                          value={actualBalInput}
                          onChange={(e) => setActualBalInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleApplyReconcile(acc);
                            else if (e.key === 'Escape') setReconcilingAcc(null);
                          }}
                          className="w-24 px-2 py-0.5 rounded bg-orbit-bg border border-emerald-500/50 text-white font-mono-num text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleApplyReconcile(acc)}
                          className="p-1 text-emerald-400 hover:bg-emerald-500/10 rounded"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setReconcilingAcc(null)}
                          className="p-1 text-slate-400 hover:text-white rounded"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setReconcilingAcc(acc.name);
                          setActualBalInput(String(isCard && ccStats ? ccStats.used : acc.balance));
                        }}
                        className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium transition"
                      >
                        <Scale className="w-3 h-3" /> {isCard ? 'Reconcile Due' : 'Reconcile'}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    {isEditingNote ? (
                      <div className="flex items-center gap-1 w-full">
                        <input
                          type="text"
                          autoFocus
                          placeholder="Add note (e.g. Auto-debit 5th)..."
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              onUpdateAccountNote(acc.name, noteInput.trim());
                              setEditingNoteAcc(null);
                            } else if (e.key === 'Escape') setEditingNoteAcc(null);
                          }}
                          className="flex-1 px-2 py-0.5 rounded bg-orbit-bg border border-white/15 text-xs text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateAccountNote(acc.name, noteInput.trim());
                            setEditingNoteAcc(null);
                          }}
                          className="p-1 text-emerald-400"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteAcc(acc.name);
                          setNoteInput(acc.note || '');
                        }}
                        className="flex items-center gap-1 text-slate-400 hover:text-slate-200 truncate max-w-full"
                      >
                        <Edit3 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{acc.note || 'Add bank note / tag...'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
        };

        if (viewMode === 'bento') {
          const activeBentoAccount =
            filteredAccounts.find((a) => a.name === selectedBentoAcc) || null;

          return (
            <div className="space-y-4">
              {/* Compact Bento Cards Grid — Name, Icon & Balance Amount Alone */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {filteredAccounts.map((acc) => {
                  const isCard = isCreditCardAccount(acc);
                  const ccStats = isCard ? computeCreditCardStats(acc) : null;
                  const badge = isCard && !customAccountIcons?.[acc.name]
                    ? { icon: <CreditCard className="w-4 h-4" />, code: 'CARD', color: '#06B6D4', bg: 'rgba(6, 182, 212, 0.16)' }
                    : getAccountBadge(acc.name, 'w-4 h-4', customAccountIcons);
                  const isSelected = activeBentoAccount?.name === acc.name;
                  return (
                    <button
                      key={acc.name}
                      type="button"
                      onClick={() =>
                        setSelectedBentoAcc((prev) => (prev === acc.name ? null : acc.name))
                      }
                      className={`group text-left rounded-2xl p-4 border transition-all duration-200 flex flex-col justify-between gap-3 ${
                        isSelected
                          ? 'bg-orbit-card border-emerald-500/60 ring-2 ring-emerald-500/20 shadow-lg shadow-emerald-500/10 -translate-y-0.5'
                          : isCard
                          ? 'bg-orbit-card border-cyan-500/20 hover:border-cyan-400/40 hover:-translate-y-0.5'
                          : 'bg-orbit-card border-white/8 hover:border-white/20 hover:-translate-y-0.5'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                          style={{ backgroundColor: badge.bg, color: badge.color }}
                        >
                          {badge.icon}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isCard && acc.last4 && (
                            <span className="text-[10px] font-mono-num text-cyan-400/80">••{acc.last4}</span>
                          )}
                          <ChevronDown
                            className={`w-4 h-4 transition-transform duration-300 shrink-0 ${
                              isSelected ? 'rotate-180 text-emerald-400' : 'text-slate-500 group-hover:text-slate-300'
                            }`}
                          />
                        </div>
                      </div>

                      <div className="min-w-0 w-full space-y-1">
                        <div className="text-xs font-semibold text-slate-300 truncate">
                          {acc.name}
                        </div>
                        <div
                          className={`text-lg sm:text-xl font-extrabold font-mono-num tracking-tight truncate ${
                            isCard && ccStats
                              ? ccStats.used > 0
                                ? 'text-rose-400'
                                : 'text-emerald-400'
                              : acc.balance >= 0
                              ? 'text-white'
                              : 'text-rose-400'
                          }`}
                        >
                          {isCard && ccStats
                            ? ccStats.used > 0
                              ? formatINR(acc.balance)
                              : `${getCurrencySymbol()}0 Clear`
                            : formatINR(acc.balance)}
                        </div>
                        {isCard && ccStats && ccStats.limit > 0 && (
                          <div className="space-y-1 pt-0.5">
                            <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  ccStats.health === 'healthy'
                                    ? 'bg-emerald-400'
                                    : ccStats.health === 'moderate'
                                    ? 'bg-amber-400'
                                    : 'bg-rose-500'
                                }`}
                                style={{ width: `${Math.min(100, ccStats.utilizationPct)}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400">
                              <span className="truncate">Avail {formatINR(ccStats.available, true)}</span>
                              <span
                                className={
                                  ccStats.health === 'healthy'
                                    ? 'text-emerald-400 font-semibold'
                                    : ccStats.health === 'moderate'
                                    ? 'text-amber-400 font-semibold'
                                    : 'text-rose-400 font-semibold'
                                }
                              >
                                {ccStats.utilizationPct}%
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* macOS-Style Unfolding Expanded Card Drawer at the Bottom */}
              {activeBentoAccount ? (
                <div
                  key={activeBentoAccount.name}
                  className="animate-mac-unfold pt-1"
                >
                  {renderAccountDetailCard(activeBentoAccount, () => setSelectedBentoAcc(null))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-white/10 py-4 px-5 text-center text-xs text-slate-500">
                  Click any bento card above to unfold its full balance breakdown, category buckets &amp; reconcile tools.
                </div>
              )}
            </div>
          );
        }

        return (
          /* REDESIGNED TILE VIEW: Calm, Scannable 3-Zone Cards */
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredAccounts.map((acc) => renderAccountDetailCard(acc))}
          </div>
        );
};
