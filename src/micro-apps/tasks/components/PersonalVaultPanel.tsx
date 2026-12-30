import React from 'react';
import { Lock, Unlock, ShieldCheck, Plus, Copy, Check, Eye, EyeOff, Edit3, Trash2, Pin, Search, KeyRound, X, Paperclip, Wand2, Download, Timer } from 'lucide-react';
import type { VaultCategory } from '../types';
import { usePersonalVault, type PersonalVaultPanelProps } from './vault/usePersonalVault';
import { QUICK_TEMPLATES, VAULT_CATEGORIES, generateStrongPassword } from './vault/vaultMeta';

export const PersonalVaultPanel: React.FC<PersonalVaultPanelProps> = (props) => {
  const ctx = usePersonalVault(props);
  const { authError, autoLockMins, busy, cAttachments, cCategory, cFields, cNotes, cTitle, cards, catFilter, copiedKey, editingCardId, encryptedVault, filteredCards, handleAttachProofFile, handleChangePassphrase, handleCopy, handleDeleteCard, handleLockVault, handleSaveCard, handleSetupVault, handleTogglePin, handleUnlockVault, nextPass, nextPassConfirm, openEditCard, openNewCard, previewAttachment, revealedFields, search, setCAttachments, setCCategory, setCFields, setCNotes, setCTitle, setCatFilter, setNextPass, setNextPassConfirm, setPreviewAttachment, setRevealedFields, setSearch, setSetupConfirm, setSetupPass, setShowCardForm, setShowChangePass, setUnlockInput, setupConfirm, setupPass, showCardForm, showChangePass, unlockInput, unlocked, updateAutoLockMins } = ctx;
  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto py-8">
        <div className="rounded-2xl bg-orbit-card border border-emerald-500/30 p-6 space-y-5 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {encryptedVault ? 'Encrypted Personal Vault' : 'Set Up Your Personal Vault'}
              </h3>
              <p className="text-xs text-slate-400">
                AES-256-GCM encrypted · Stored only as ciphertext · Viewable only inside Orbit Hub
              </p>
            </div>
          </div>

          {!encryptedVault ? (
            <form onSubmit={handleSetupVault} className="space-y-3.5">
              <p className="text-xs text-slate-300 leading-relaxed">
                Keep PAN, Aadhaar, Bank IFSC, UPI IDs, Addresses, UAN, and Wi-Fi details ready for <strong>1-click copy</strong>. Everything is encrypted with your master passphrase before saving.
              </p>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Create Master Passphrase</label>
                <input
                  type="password"
                  required
                  autoFocus
                  placeholder="Enter a memorable passphrase..."
                  value={setupPass}
                  onChange={(e) => setSetupPass(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Confirm Passphrase</label>
                <input
                  type="password"
                  required
                  placeholder="Re-enter passphrase..."
                  value={setupConfirm}
                  onChange={(e) => setSetupConfirm(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              {authError && <p className="text-xs text-rose-400 font-medium">{authError}</p>}
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition"
              >
                <Lock className="w-3.5 h-3.5" /> {busy ? 'Encrypting...' : 'Create Encrypted Vault'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleUnlockVault} className="space-y-3.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Master Passphrase</label>
                <input
                  type="password"
                  required
                  autoFocus
                  placeholder="Enter passphrase to unlock..."
                  value={unlockInput}
                  onChange={(e) => setUnlockInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              {authError && <p className="text-xs text-rose-400 font-medium">{authError}</p>}
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoLockMins === 0}
                  onChange={(e) => updateAutoLockMins(e.target.checked ? 0 : 15)}
                  className="rounded accent-emerald-500"
                />
                Keep unlocked until I lock manually (persists across tabs)
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition"
              >
                <Unlock className="w-3.5 h-3.5" /> {busy ? 'Decrypting...' : 'Unlock Personal Vault'}
              </button>
              <p className="text-[10px] text-slate-500 text-center">
                Last encrypted: {new Date(encryptedVault.updatedAt).toLocaleString('en-IN')}
              </p>
            </form>
          )}
        </div>
      </div>
    );
  }

  // UNLOCKED QUICK-COPY VAULT VIEW
  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="rounded-2xl bg-orbit-card border border-emerald-500/25 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              Personal Info Vault
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400">
                AES-256 Encrypted
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Click any field to copy immediately · Saved encrypted on disk &amp; sync
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search PAN, IFSC, address..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none w-48"
            />
          </div>
          <button
            type="button"
            onClick={() => openNewCard()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition"
          >
            <Plus className="w-3.5 h-3.5" /> Add Detail Card
          </button>
          <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-orbit-bg border border-white/10 text-[11px] text-slate-400">
            <Timer className="w-3 h-3 text-indigo-400" />
            <select
              value={autoLockMins}
              onChange={(e) => updateAutoLockMins(Number(e.target.value))}
              title="Auto-lock vault after inactivity"
              className="bg-transparent text-slate-200 focus:outline-none text-[11px]"
            >
              <option value={0} className="bg-orbit-card">Keep unlocked (Manual lock)</option>
              <option value={5} className="bg-orbit-card">Auto-lock 5m</option>
              <option value={15} className="bg-orbit-card">Auto-lock 15m</option>
              <option value={30} className="bg-orbit-card">Auto-lock 30m</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => setShowChangePass((v) => !v)}
            title="Change vault passphrase"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 transition"
          >
            <KeyRound className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleLockVault}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-semibold text-xs transition"
          >
            <Lock className="w-3.5 h-3.5" /> Lock
          </button>
        </div>
      </div>

      {/* Change Passphrase Form */}
      {showChangePass && (
        <form
          onSubmit={handleChangePassphrase}
          className="rounded-2xl bg-orbit-card border border-indigo-500/35 p-4 flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[180px]">
            <label className="block text-[10px] text-slate-400 mb-1">New Master Passphrase</label>
            <input
              type="password"
              required
              minLength={4}
              value={nextPass}
              onChange={(e) => setNextPass(e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
            />
          </div>
          <div className="flex-1 min-w-[180px]">
            <label className="block text-[10px] text-slate-400 mb-1">Confirm New Passphrase</label>
            <input
              type="password"
              required
              minLength={4}
              value={nextPassConfirm}
              onChange={(e) => setNextPassConfirm(e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy || nextPass.length < 4 || nextPass !== nextPassConfirm}
            className="px-4 py-1.5 rounded-xl bg-emerald-500 disabled:opacity-40 text-slate-950 font-semibold text-xs h-[34px]"
          >
            Re-Encrypt Vault
          </button>
          <button
            type="button"
            onClick={() => setShowChangePass(false)}
            className="px-3 py-1.5 rounded-xl bg-white/5 text-slate-300 text-xs h-[34px]"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Quick Templates + Category Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-orbit-card border border-white/8">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
              catFilter === 'all' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
            }`}
          >
            All ({cards.length})
          </button>
          {VAULT_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFilter(c.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                catFilter === c.id ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_TEMPLATES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => openNewCard(tpl)}
              className="text-[10px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-emerald-500/15 text-slate-300 hover:text-emerald-300 border border-white/8 transition"
            >
              + {tpl.label}
            </button>
          ))}
        </div>
      </div>

      {/* Add / Edit Detail Card Form */}
      {showCardForm && (
        <form
          onSubmit={handleSaveCard}
          className="rounded-2xl bg-orbit-card border border-emerald-500/40 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              {editingCardId ? 'Edit Encrypted Detail Card' : 'New Encrypted Detail Card'}
            </span>
            <button type="button" onClick={() => setShowCardForm(false)} className="p-1 text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[10px] text-slate-400 mb-1">Card Title *</label>
              <input
                type="text"
                required
                autoFocus
                placeholder="e.g. PAN & Aadhaar, HDFC Bank Details, Home Address"
                value={cTitle}
                onChange={(e) => setCTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Category</label>
              <select
                value={cCategory}
                onChange={(e) => setCCategory(e.target.value as VaultCategory)}
                className="w-full px-2.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
              >
                {VAULT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id} className="bg-orbit-card">{c.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                Fields (1-Click Copyable)
              </span>
              <button
                type="button"
                onClick={() =>
                  setCFields([...cFields, { id: `f_${Date.now()}`, label: '', value: '', sensitive: false }])
                }
                className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" /> Add Field
              </button>
            </div>
            {cFields.map((f, idx) => (
              <div key={f.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Label (e.g. PAN, IFSC)"
                  value={f.label}
                  onChange={(e) =>
                    setCFields(cFields.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
                  }
                  className="sm:col-span-4 px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
                />
                <div className="sm:col-span-5 flex items-center gap-1">
                  <input
                    type="text"
                    placeholder="Value..."
                    value={f.value}
                    onChange={(e) =>
                      setCFields(cFields.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x)))
                    }
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                  />
                  {f.label.toLowerCase().includes('pass') && (
                    <button
                      type="button"
                      onClick={() =>
                        setCFields(
                          cFields.map((x, i) =>
                            i === idx ? { ...x, value: generateStrongPassword(16), sensitive: true } : x
                          )
                        )
                      }
                      title="Generate strong 16-char password"
                      className="p-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 shrink-0"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <label className="sm:col-span-2 flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(f.sensitive)}
                    onChange={(e) =>
                      setCFields(cFields.map((x, i) => (i === idx ? { ...x, sensitive: e.target.checked } : x)))
                    }
                    className="accent-emerald-500"
                  />
                  Mask
                </label>
                <button
                  type="button"
                  onClick={() => setCFields(cFields.filter((_, i) => i !== idx))}
                  className="sm:col-span-1 p-1 text-slate-500 hover:text-rose-400 justify-self-end"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Encrypted Proof File / Image Attachments */}
          <div className="space-y-2 pt-1 border-t border-white/6">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
                <Paperclip className="w-3 h-3 text-emerald-400" /> Encrypted Proof Attachments (Image / PDF, max 4 MB)
              </span>
              <label className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-emerald-400 cursor-pointer">
                + Attach Proof
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleAttachProofFile}
                  className="hidden"
                />
              </label>
            </div>
            {cAttachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {cAttachments.map((att) => (
                  <span
                    key={att.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orbit-bg border border-white/10 text-[11px] text-slate-200"
                  >
                    <Paperclip className="w-3 h-3 text-indigo-400" />
                    <span className="truncate max-w-[160px]">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => setCAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <input
            type="text"
            placeholder="Optional notes..."
            value={cNotes}
            onChange={(e) => setCNotes(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white focus:outline-none"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCardForm(false)}
              className="px-3 py-1.5 rounded-xl bg-white/5 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs"
            >
              Encrypt &amp; Save
            </button>
          </div>
        </form>
      )}

      {/* Cards Grid */}
      {filteredCards.length === 0 ? (
        <div className="rounded-2xl bg-orbit-card border border-dashed border-white/10 p-10 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-emerald-400/70 mx-auto" />
          <p className="text-sm font-semibold text-white">Your Encrypted Vault is Ready</p>
          <p className="text-xs text-slate-400">
            Use one of the quick templates above (PAN/Aadhaar, Bank Account, Home Address, Work/UAN) or click <strong>+ Add Detail Card</strong>.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCards.map((card) => {
            const meta = VAULT_CATEGORIES.find((c) => c.id === card.category) || VAULT_CATEGORIES[5];
            const copyAllText = card.fields.map((f) => `${f.label}: ${f.value}`).join('\n');
            return (
              <div
                key={card.id}
                className={`rounded-2xl bg-orbit-card border p-4 space-y-3 transition ${
                  card.pinned ? 'border-emerald-500/40' : 'border-white/8 hover:border-white/15'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${meta.color}20`, color: meta.color }}
                    >
                      {meta.icon}
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-white truncate">{card.title}</h4>
                      <span className="text-[10px] text-slate-500">{meta.label}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(`all_${card.id}`, copyAllText)}
                      title="Copy all fields"
                      className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] font-semibold text-slate-300 flex items-center gap-1"
                    >
                      {copiedKey === `all_${card.id}` ? (
                        <><Check className="w-3 h-3 text-emerald-400" /> Copied</>
                      ) : (
                        <><Copy className="w-3 h-3" /> All</>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePin(card.id)}
                      title={card.pinned ? 'Unpin' : 'Pin to top'}
                      className={`p-1 rounded-lg transition ${card.pinned ? 'text-emerald-400' : 'text-slate-500 hover:text-white'}`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditCard(card)}
                      title="Edit card"
                      className="p-1 text-slate-400 hover:text-emerald-400"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCard(card.id, card.title)}
                      title="Delete card"
                      className="p-1 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Quick-Copy Fields */}
                <div className="space-y-1.5">
                  {card.fields.map((f) => {
                    const fKey = `${card.id}_${f.id}`;
                    const isMasked = Boolean(f.sensitive) && !revealedFields[fKey];
                    return (
                      <div
                        key={f.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/6 group"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="block text-[10px] uppercase tracking-wider text-slate-500">
                            {f.label}
                          </span>
                          <span className="block text-xs font-mono-num text-slate-100 truncate">
                            {isMasked ? '••••••••••••' : f.value || '—'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {f.sensitive && (
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedFields((prev) => ({ ...prev, [fKey]: !prev[fKey] }))
                              }
                              title={isMasked ? 'Reveal' : 'Hide'}
                              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10"
                            >
                              {isMasked ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!f.value}
                            onClick={() => handleCopy(fKey, f.value)}
                            title={`Copy ${f.label}`}
                            className={`px-2 py-1 rounded-md text-[10px] font-semibold flex items-center gap-1 transition ${
                              copiedKey === fKey
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : 'bg-white/5 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-300'
                            }`}
                          >
                            {copiedKey === fKey ? (
                              <><Check className="w-3 h-3" /> Copied</>
                            ) : (
                              <><Copy className="w-3 h-3" /> Copy</>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {card.attachments && card.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/5">
                    {card.attachments.map((att) => (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => setPreviewAttachment(att)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 text-[10px] font-semibold transition"
                      >
                        <Paperclip className="w-3 h-3" /> {att.name}
                      </button>
                    ))}
                  </div>
                )}

                {card.notes && (
                  <p className="text-[11px] text-slate-400 pt-1 border-t border-white/5">{card.notes}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Encrypted Proof Lightbox Preview Modal */}
      {previewAttachment && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 orbit-sheet-fade">
          <div className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/10 overflow-hidden shadow-2xl pb-safe orbit-enter-soft">
            <div className="sm:hidden flex justify-center pt-2 pb-1">
              <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
            </div>
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/8">
              <span className="text-xs font-bold text-white truncate">{previewAttachment.name}</span>
              <div className="flex items-center gap-2">
                <a
                  href={previewAttachment.dataUrl}
                  download={previewAttachment.name}
                  className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 text-[11px] font-semibold"
                >
                  <Download className="w-3 h-3" /> Download
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewAttachment(null)}
                  aria-label="Close attachment preview"
                  className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 max-h-[75vh] overflow-auto flex items-center justify-center bg-orbit-bg">
              {previewAttachment.mimeType.startsWith('image/') ? (
                <img loading="lazy" decoding="async"
                  src={previewAttachment.dataUrl}
                  alt={previewAttachment.name}
                  className="max-w-full max-h-[68vh] rounded-xl object-contain"
                />
              ) : (
                <iframe
                  src={previewAttachment.dataUrl}
                  title={previewAttachment.name}
                  className="w-full h-[68vh] rounded-xl border border-white/10 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
