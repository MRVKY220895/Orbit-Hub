import React from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { Plus, Trash2, ExternalLink, Sparkles, ArrowUpRight, RotateCcw, Pencil, X, Users, Link2, Loader2 } from 'lucide-react';
import type { WishlistItem } from '../../types';
import { formatINR } from './homeShopMeta';
import type { HomeShopController } from './useHomeShop';

export const HomeShopWishlistTab: React.FC<{ ctx: HomeShopController }> = ({ ctx }) => {
  const { allMembers, editingWId, handleAddMember, handleFetchWishlistUrl, handleRemoveMember, handleSaveWishlistItem, newMemberName, onCreateFinanceGoal, onLogExpenseToFinance, onNotify, onSaveWishlist, resetWishlistForm, setNewMemberName, setShowMemberMgr, setWCat, setWForPerson, setWLink, setWMemberFilter, setWName, setWNotes, setWPrice, setWPriority, showMemberMgr, startEditWishlist, subTab, wCat, wFetchingUrl, wForPerson, wLink, wMemberFilter, wName, wNotes, wPrice, wPriority, wishlistItems } = ctx;
  return (
    <>
      {subTab === 'wishlist' && (
        <div className="space-y-4">
          {/* Member Filter & Add/Remove Member Bar */}
          <div className="p-3 rounded-2xl bg-orbit-card border border-white/8 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1 mr-1">
                <Users className="w-3.5 h-3.5 text-pink-400" /> For:
              </span>
              <button
                type="button"
                onClick={() => setWMemberFilter('ALL')}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer ${
                  wMemberFilter === 'ALL' ? 'bg-pink-500/20 text-pink-300' : 'bg-white/5 text-slate-400'
                }`}
              >
                All ({wishlistItems.length})
              </button>
              {allMembers.map((mem) => (
                <span
                  key={mem}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold ${
                    wMemberFilter === mem ? 'bg-pink-500/20 text-pink-300' : 'bg-white/5 text-slate-300'
                  }`}
                >
                  <button type="button" onClick={() => setWMemberFilter(mem)} className="cursor-pointer">
                    {mem}
                  </button>
                  {mem !== 'Personal' && showMemberMgr && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(mem)}
                      className="text-rose-400 hover:text-rose-300 ml-0.5 cursor-pointer"
                      title={`Remove ${mem}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowMemberMgr((s) => !s)}
              className="px-2.5 py-1 rounded-xl bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer"
            >
              {showMemberMgr ? 'Done' : '+ Add / Remove Member'}
            </button>
          </div>

          {showMemberMgr && (
            <div className="p-3 rounded-2xl bg-orbit-card border border-pink-500/30 flex items-center gap-2">
              <input
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                placeholder="Add member (e.g. Partner, Amma, Appa, Friend)"
                className="flex-1 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              />
              <button
                type="button"
                onClick={handleAddMember}
                className="px-3.5 py-1.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-bold text-xs cursor-pointer"
              >
                Add Member
              </button>
            </div>
          )}

          {/* Add / Edit Wishlist Form */}
          <form
            onSubmit={handleSaveWishlistItem}
            className="p-4 rounded-2xl bg-orbit-card border border-white/8 grid grid-cols-1 sm:grid-cols-6 gap-2.5"
          >
            <input
              value={wName}
              onChange={(e) => setWName(e.target.value)}
              placeholder="Long-term item (e.g. Dyson Vacuum, MacBook Air)"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              required
            />
            <select
              value={wForPerson}
              onChange={(e) => setWForPerson(e.target.value)}
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-pink-200"
            >
              {allMembers.map((m) => (
                <option key={m} value={m}>
                  For: {m}
                </option>
              ))}
            </select>
            <select
              value={wCat}
              onChange={(e) => setWCat(e.target.value as WishlistItem['category'])}
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
            >
              <option>Tech &amp; Gadgets</option>
              <option>Home &amp; Appliance</option>
              <option>Fashion</option>
              <option>Travel &amp; Gear</option>
              <option>Health &amp; Fitness</option>
              <option>Gift</option>
              <option>Other</option>
            </select>
            <input
              type="number"
              min="0"
              value={wPrice}
              onChange={(e) => setWPrice(e.target.value)}
              placeholder={`Target Price ${getCurrencySymbol()}`}
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
            <select
              value={wPriority}
              onChange={(e) => setWPriority(e.target.value as WishlistItem['priority'])}
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
            >
              <option value="must">Must Have</option>
              <option value="nice">Nice to Have</option>
              <option value="dream">Dream</option>
            </select>

            <div className="sm:col-span-3 flex items-center gap-1.5">
              <input
                value={wLink}
                onChange={(e) => setWLink(e.target.value)}
                placeholder="Product Link (https://amazon.in/...)"
                className="flex-1 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/8 text-[11px] text-slate-200"
              />
              {wLink.trim().startsWith('http') && (
                <button
                  type="button"
                  disabled={wFetchingUrl}
                  onClick={handleFetchWishlistUrl}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {wFetchingUrl ? <Loader2 className="w-3 h-3 animate-spin" /> : <Link2 className="w-3 h-3" />}
                  Fetch Image
                </button>
              )}
            </div>
            <input
              value={wNotes}
              onChange={(e) => setWNotes(e.target.value)}
              placeholder="Notes (e.g. Wait for Diwali sale)"
              className="sm:col-span-2 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/8 text-[11px] text-slate-200"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="flex-1 px-3 py-1.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {editingWId ? 'Update' : 'Add Wish'}
              </button>
              {editingWId && (
                <button type="button" onClick={resetWishlistForm} className="p-1.5 rounded-xl bg-white/8 text-slate-300 cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {wishlistItems
              .filter((w) => wMemberFilter === 'ALL' || (w.forPerson || 'Personal') === wMemberFilter)
              .map((w) => (
                <div
                  key={w.id}
                  className={`p-4 rounded-2xl border space-y-2.5 ${
                    w.status === 'purchased'
                      ? 'bg-emerald-500/8 border-emerald-500/25 opacity-75'
                      : 'bg-orbit-card border-white/10'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {w.imageUrl && (
                      <img loading="lazy" decoding="async"
                        src={w.imageUrl}
                        alt={w.name}
                        className="w-16 h-16 rounded-xl object-cover border border-white/10 shrink-0 bg-orbit-bg"
                      />
                    )}
                    <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`text-sm font-bold ${w.status === 'purchased' ? 'line-through text-slate-400' : 'text-white'}`}>
                            {w.name}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-500/15 text-pink-300">
                            {w.forPerson || 'Personal'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/8 text-slate-300">
                            {w.category}
                          </span>
                        </div>
                        {w.notes && <p className="text-[11px] text-slate-400 mt-1">{w.notes}</p>}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-base font-extrabold text-pink-300">{formatINR(w.targetPrice)}</div>
                        <span className="text-[10px] uppercase font-bold text-slate-400">{w.priority}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/6">
                    {!w.syncedToFinanceGoal && w.status !== 'purchased' && w.targetPrice > 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          await onCreateFinanceGoal({ name: w.name, targetAmount: w.targetPrice });
                          onSaveWishlist(
                            wishlistItems.map((x) => (x.id === w.id ? { ...x, syncedToFinanceGoal: true } : x))
                          );
                          onNotify(`Created Savings Goal "${w.name}" in Orbit Finances!`);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" /> Add to Finance Goals
                      </button>
                    )}
                    {w.status !== 'purchased' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          if (w.targetPrice > 0) {
                            await onLogExpenseToFinance({
                              amount: w.targetPrice,
                              category: 'Shopping',
                              subCategory: w.category,
                              notes: `Wishlist Purchased (${w.forPerson || 'Personal'}): ${w.name}`,
                            });
                          }
                          onSaveWishlist(
                            wishlistItems.map((x) => (x.id === w.id ? { ...x, status: 'purchased' } : x))
                          );
                          onNotify(`Marked "${w.name}" purchased & logged to Finances!`);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowUpRight className="w-3 h-3" /> Bought â†’ Log
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onSaveWishlist(
                            wishlistItems.map((x) => (x.id === w.id ? { ...x, status: 'saving' } : x))
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-white/5 text-slate-300 text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Reopen
                      </button>
                    )}
                    {w.link && (
                      <a
                        href={w.link}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-indigo-300 text-[11px] flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> Link
                      </a>
                    )}
                    <div className="ml-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditWishlist(w)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSaveWishlist(wishlistItems.filter((x) => x.id !== w.id))}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </>
  );
};
