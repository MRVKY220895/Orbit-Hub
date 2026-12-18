import React from 'react';
import { Users, Plus, BookUser, Sparkles } from 'lucide-react';
import { formatINR } from '../store';
import { useSplitsView, type SplitsViewProps } from './splits/useSplitsView';
import { computeGroupBalances } from './splits/splitsMeta';
import { SplitsDirectoryForms } from './splits/SplitsDirectoryForms';
import { SplitsActiveGroup } from './splits/SplitsActiveGroup';

export const SplitsView: React.FC<SplitsViewProps> = (props) => {
  const ctx = useSplitsView(props);
  const { activeGroup, contacts, globalTotals, groups, onSaveContacts, setSelectedGroupId, setShowAddSpend, setShowFriendsDir, setShowNewGroup, showFriendsDir } = ctx;
  return (
    <div className="space-y-6">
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
                  : 'bg-orbit-card border-white/10 text-slate-200 hover:border-white/20'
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
      <SplitsDirectoryForms ctx={ctx} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-2xl bg-orbit-card border border-emerald-500/25">
          <span className="block text-[10px] uppercase tracking-wider text-emerald-400">Friends Owe You</span>
          <span className="text-2xl font-bold font-mono-num text-emerald-400">{formatINR(globalTotals.owedToMe)}</span>
        </div>
        <div className="p-4 rounded-2xl bg-orbit-card border border-rose-500/25">
          <span className="block text-[10px] uppercase tracking-wider text-rose-400">You Owe Friends</span>
          <span className="text-2xl font-bold font-mono-num text-rose-400">{formatINR(globalTotals.iOwe)}</span>
        </div>
        <div className="p-4 rounded-2xl bg-orbit-card border border-white/8">
          <span className="block text-[10px] uppercase tracking-wider text-slate-400">Active Split Groups</span>
          <span className="text-2xl font-bold font-mono-num text-white">{groups.length}</span>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl bg-orbit-card border border-dashed border-white/10 p-10 text-center space-y-2">
          <Sparkles className="w-6 h-6 text-emerald-400 mx-auto" />
          <p className="text-sm font-semibold text-white">No Split Groups Yet</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Click <strong>+ New Split Group</strong> to track movie tickets, outings, trips, or shared bills with friends, export a visual PNG/WhatsApp snapshot, and sync settlements to your Finance Ledger.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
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
                      ? 'bg-orbit-card border-emerald-500/45 shadow-sm'
                      : 'bg-orbit-card/60 border-white/6 hover:border-white/15'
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
          <SplitsActiveGroup ctx={ctx} />
        </div>
      )}
    </div>
  );
};
