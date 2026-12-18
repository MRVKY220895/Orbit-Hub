import React from 'react';
import { Trash2, X, BookUser } from 'lucide-react';
import type { SplitGroup } from '../../types';
import type { SplitsViewController } from './useSplitsView';

export const SplitsDirectoryForms: React.FC<{ ctx: SplitsViewController }> = ({ ctx }) => {
  const { cName, cPhone, cUpi, contacts, editingContactId, gDate, gFriends, gMyName, gName, gTag, gUpi, handleCreateGroup, handleSaveContact, onSaveContacts, setCName, setCPhone, setCUpi, setEditingContactId, setGDate, setGFriends, setGMyName, setGName, setGTag, setGUpi, setShowFriendsDir, setShowNewGroup, showFriendsDir, showNewGroup } = ctx;
  return (
    <>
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
    </>
  );
};
