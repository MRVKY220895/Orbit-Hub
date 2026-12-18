import React from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { orbitConfirm } from '../../../../shell/ConfirmDialog';
import { Plus, Trash2, X, Copy, Check, Image as ImageIcon, ArrowRight, CheckCircle2, Link2, UserPlus, Receipt, Share2, ExternalLink } from 'lucide-react';
import { formatINR } from '../../store';
import { buildUpiPayLink, downloadSnapshotPNG } from './splitsMeta';
import type { SplitsViewController } from './useSplitsView';

export const SplitsActiveGroup: React.FC<{ ctx: SplitsViewController }> = ({ ctx }) => {
  const { accounts, activeBalances, activeGroup, categories, copiedId, copiedPayKey, groups, handleAddSpend, handleConfirmSettlement, handleCopyPayLink, handleCopySnapshot, lookupUpiForMember, newMemberName, onSaveContacts, onSaveGroups, onSyncExpenseToFinance, openAddSpendForm, sAmount, sCustomValues, sIncluded, sPaidBy, sSplitMode, sSyncAccount, sSyncCategory, sSyncMode, sSyncToFinance, sTitle, setCName, setCPhone, setCUpi, setEditingContactId, setNewMemberName, setSAmount, setSCustomValues, setSIncluded, setSPaidBy, setSSplitMode, setSSyncAccount, setSSyncCategory, setSSyncMode, setSSyncToFinance, setSTitle, setSelectedGroupId, setSettleAccount, setSettleSync, setSettlingTransfer, setShowAddSpend, setShowFriendsDir, settleAccount, settleSync, settlingTransfer, showAddSpend, updateActiveGroup } = ctx;
  return (
    <>
          {activeGroup && activeBalances && (
            <div className="lg:col-span-8 space-y-4">
              {/* Group Action Header + Snapshot Buttons */}
              <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-4">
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
                          : 'bg-orbit-bg text-slate-200 border border-white/10'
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
                      className="w-28 px-2.5 py-1 rounded-full bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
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
                  className="rounded-2xl bg-orbit-card border border-emerald-500/35 p-4 space-y-3.5"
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
                        className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">{`Total Amount ${getCurrencySymbol()} *`}</label>
                      <input
                        type="number"
                        required
                        step="0.01"
                        placeholder="e.g. 1600"
                        value={sAmount}
                        onChange={(e) => setSAmount(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Paid By</label>
                      <select
                        value={sPaidBy}
                        onChange={(e) => setSPaidBy(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
                      >
                        {activeGroup.members.map((m) => (
                          <option key={m} value={m} className="bg-orbit-card">{m}</option>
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
                              : 'bg-orbit-bg text-slate-400 border border-white/8'
                          }`}
                        >
                          {mode === 'equal' ? 'Equal Split' : mode === 'exact' ? `Exact ${getCurrencySymbol()}` : 'Percentage %'}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {activeGroup.members.map((m) => {
                        const totalNum = parseFloat(sAmount) || 0;
                        const includedCount = activeGroup.members.filter((x) => sIncluded[x] !== false).length || 1;
                        return (
                          <div key={m} className="p-2 rounded-xl bg-orbit-bg border border-white/8 flex items-center justify-between gap-2 text-xs">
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
                                  {sIncluded[m] !== false && totalNum > 0 ? formatINR(totalNum / includedCount) : `${getCurrencySymbol()}0`}
                                </span>
                              </label>
                            ) : (
                              <>
                                <span className="text-slate-200 truncate">{m}</span>
                                <input
                                  type="number"
                                  step="0.01"
                                  placeholder={sSplitMode === 'exact' ? `${getCurrencySymbol()}` : '%'}
                                  value={sCustomValues[m] || ''}
                                  onChange={(e) => setSCustomValues({ ...sCustomValues, [m]: e.target.value })}
                                  className="w-20 px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-right font-mono-num text-xs text-white focus:outline-none"
                                />
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sync to Finance Ledger Toggle */}
                  <div className="rounded-xl bg-orbit-bg border border-indigo-500/25 p-3 space-y-2.5">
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
                            className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                          >
                            <option value="full" className="bg-orbit-card">Full Paid Amount (track reimbursements)</option>
                            <option value="my-share" className="bg-orbit-card">Only My Share</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Bank Account</label>
                          <select
                            value={sSyncAccount}
                            onChange={(e) => setSSyncAccount(e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                          >
                            {accounts.map((a) => (
                              <option key={a.name} value={a.name} className="bg-orbit-card">{a.name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Category</label>
                          <select
                            value={sSyncCategory}
                            onChange={(e) => setSSyncCategory(e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                          >
                            {categories.map((c) => (
                              <option key={c} value={c} className="bg-orbit-card">{c}</option>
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
              <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3">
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
                        className="p-3 rounded-xl bg-orbit-bg border border-white/6 space-y-2 text-xs"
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
                            className="px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
                          >
                            {accounts.map((a) => (
                              <option key={a.name} value={a.name} className="bg-orbit-card">{a.name}</option>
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
              <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-3">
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
                        className="p-3 rounded-xl bg-orbit-bg border border-white/6 flex flex-wrap items-start justify-between gap-2"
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
    </>
  );
};
