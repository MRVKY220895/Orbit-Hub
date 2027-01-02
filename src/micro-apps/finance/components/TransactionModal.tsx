import React, { useRef, useState } from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import { compressImageFileToDataUrl } from '../../../core/imageCompress';
import { X, ArrowRight, Trash2, Plus, Search, Calendar, Clock, Split, Wallet, Layers, AlertTriangle, Calculator, Delete, ChevronDown, CreditCard, Camera, ClipboardPaste, ShoppingBasket, Loader2, Sparkles, Undo2 } from 'lucide-react';
import { computeCreditCardStats, isCreditCardAccount } from '../creditCardEngine';
import { getCategoryIcon } from '../icons';
import { computeItemsTotal, makeLineItemId, scanBillImageWithGemini } from '../billItems';
import { formatINR } from '../store';
import type { TransactionType } from '../types';
import { TransactionItemsEditor } from './txmodal/TransactionItemsEditor';
import { useTransactionModal, type TransactionModalProps } from './txmodal/useTransactionModal';
import { safeEvalCalc } from './txmodal/txModalMeta';

export const TransactionModal: React.FC<TransactionModalProps> = (props) => {
  const ctx = useTransactionModal(props);
  const { account, accountBalanceMap, accountMetaMap, accounts, addingCategory, addingSubCategory, amount, amountIsExpr, applyCategorySuggestion, askGeminiCategory, autoAppliedInfo, bucketAccount, calcExpr, catDropdownOpen, catPrediction, catSearch, categories, category, computedAccounts, customCategory, customCategoryIcons, customSubCategory, dateStr, editing, enableSplitMode, evaluatedAmount, filteredCategories, geminiCatBusy, geminiCatErr, handleSetNow, handleSubmit, hasGeminiKey, itemsFeedback, itemsPasteOpen, itemsPickerOpen, lineItems, livePreview, markCategoryManuallyPicked, notes, onClose, onDelete, pantrySuggestions, profileId, setAccount, setAddingCategory, setAddingSubCategory, setAmount, setBucketAccount, setCalcExpr, setCatDropdownOpen, setCatSearch, setCategory, setCustomCategory, setCustomSubCategory, setDateStr, setItemsFeedback, setItemsPasteOpen, setItemsPickerOpen, setLineItems, setNotes, setShowCalc, setSplitMode, setSplits, setSubCategory, setSubDropdownOpen, setSyncRowIds, setSyncTargets, setSyncToGrocery, setTimeStr, setToAccount, setType, showCalc, splitMode, splitTotal, splits, subCategoriesMap, subCategory, subDropdownOpen, syncRowIds, syncTargets, syncToGrocery, timeStr, toAccount, type, undoAutoCategory } = ctx;
  const billFileRef = useRef<HTMLInputElement | null>(null);
  const [billScanning, setBillScanning] = useState(false);
  if (!ctx.isOpen) return null;
  const formatAccountOption = (a: string) => {
    const meta = accountMetaMap.get(a);
    const bal = accountBalanceMap.get(a);
    if (meta && isCreditCardAccount(meta)) {
      const st = computeCreditCardStats(meta);
      const dueLabel = st.used > 0 ? `Due ${formatINR(st.used, true)}` : `${getCurrencySymbol()}0 Clear`;
      return st.limit > 0 ? `${a} (${dueLabel} · Avail ${formatINR(st.available, true)})` : `${a} (${dueLabel})`;
    }
    return bal !== undefined ? `${a} (${formatINR(bal)})` : a;
  };
  const fromMeta = accountMetaMap.get(account);
  const toMeta = accountMetaMap.get(toAccount);
  const isFromCard = Boolean(fromMeta && isCreditCardAccount(fromMeta));
  const isToCard = Boolean(toMeta && isCreditCardAccount(toMeta));
  const fromCardPreview = isFromCard && fromMeta
    ? computeCreditCardStats({ ...fromMeta, balance: livePreview.fromAfter })
    : null;
  const toCardBefore = isToCard && toMeta
    ? computeCreditCardStats({ ...toMeta, balance: livePreview.toBase })
    : null;
  const toCardAfter = isToCard && toMeta
    ? computeCreditCardStats({ ...toMeta, balance: livePreview.toAfter })
    : null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl bg-orbit-card border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <h2 className="text-base font-semibold text-white">
            {editing ? 'Edit Transaction' : splitMode ? 'Split Expense Transaction' : 'New Transaction'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[86vh] overflow-y-auto">
          {/* Type Switcher */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-orbit-bg border border-white/6">
            {(['expense', 'income', 'transfer'] as TransactionType[]).map((t) => {
              const active = type === t;
              const activeStyles =
                t === 'expense'
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                  : t === 'income'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40';
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setType(t);
                    if (t !== 'expense') setSplitMode(false);
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg border transition capitalize ${
                    active ? activeStyles : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t === 'expense' ? '(-) Expense' : t === 'income' ? '(+) Income' : '(*) Transfer'}
                </button>
              );
            })}
          </div>

          {/* Amount + Account Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!splitMode ? (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Amount (INR)
                  </label>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowCalc((v) => {
                          if (!v) setCalcExpr(amount || '');
                          return !v;
                        });
                      }}
                      className={`text-[11px] font-semibold flex items-center gap-1 transition ${
                        showCalc ? 'text-emerald-400' : 'text-slate-400 hover:text-emerald-400'
                      }`}
                    >
                      <Calculator className="w-3 h-3" /> Calc
                    </button>
                    {!editing && type === 'expense' && (
                      <button
                        type="button"
                        onClick={enableSplitMode}
                        className="text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                      >
                        <Split className="w-3 h-3" /> Split Spend
                      </button>
                    )}
                  </div>
                </div>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-semibold text-slate-400">
                    {getCurrencySymbol()}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    autoFocus
                    placeholder="0.00 · e.g. 90+58"
                    value={amount}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9.+\-*/×÷−()\s]/g, '');
                      setAmount(val);
                      if (showCalc) setCalcExpr(val);
                    }}
                    onBlur={() => {
                      if (amountIsExpr && evaluatedAmount > 0) {
                        setAmount(String(evaluatedAmount));
                        setCalcExpr(String(evaluatedAmount));
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === '=' && amountIsExpr && evaluatedAmount > 0) {
                        e.preventDefault();
                        setAmount(String(evaluatedAmount));
                        setCalcExpr(String(evaluatedAmount));
                      }
                    }}
                    className={`w-full pl-8 ${amountIsExpr ? 'pr-24' : 'pr-3'} py-2.5 rounded-xl bg-orbit-bg border border-white/10 focus:border-emerald-500/60 focus:outline-none text-xl font-bold font-mono-num text-white placeholder:text-xs placeholder:font-normal placeholder:font-sans placeholder:text-slate-500`}
                  />
                  {amountIsExpr && evaluatedAmount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setAmount(String(evaluatedAmount));
                        setCalcExpr(String(evaluatedAmount));
                      }}
                      title="Click to apply calculated total"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-400 text-xs font-mono-num font-bold hover:bg-emerald-500/25 transition"
                    >
                      = {formatINR(evaluatedAmount)}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Split Total
                  </span>
                  <button
                    type="button"
                    onClick={() => setSplitMode(false)}
                    className="text-[11px] text-slate-400 hover:text-white"
                  >
                    Single mode
                  </button>
                </div>
                <div className="px-3.5 py-2.5 rounded-xl bg-orbit-bg border border-indigo-500/30 text-xl font-bold font-mono-num text-indigo-300">
                  {getCurrencySymbol()}{splitTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
              </div>
            )}

            {type !== 'transfer' ? (
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                  Account
                </label>
                <select
                  required
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  className={`w-full px-3 py-3 rounded-xl bg-orbit-bg border border-white/10 text-sm focus:border-emerald-500 focus:outline-none ${
                    account ? 'text-white' : 'text-slate-400'
                  }`}
                >
                  <option value="" disabled className="bg-orbit-card text-slate-400">
                    Select account...
                  </option>
                  {accounts.map((a) => (
                    <option key={a} value={a} className="bg-orbit-card text-white">
                      {formatAccountOption(a)}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex items-end">
                <p className="text-[11px] text-slate-400 pb-2">
                  Select Source and Destination accounts below.
                </p>
              </div>
            )}
          </div>

          {/* Quick Inline Calculator Pad */}
          {showCalc && !splitMode && (() => {
            const evalResult = safeEvalCalc(calcExpr);
            const pushKey = (k: string) => {
              const next = k === 'C' ? '' : k === 'BKSP' ? calcExpr.slice(0, -1) : calcExpr + k;
              setCalcExpr(next);
              const res = safeEvalCalc(next);
              if (res !== null && res > 0) setAmount(String(res));
              else if (next === '') setAmount('');
            };
            const applyResult = () => {
              if (evalResult !== null && evalResult > 0) {
                setAmount(String(evalResult));
                setCalcExpr(String(evalResult));
              }
              setShowCalc(false);
            };
            return (
              <div className="rounded-xl bg-orbit-bg border border-emerald-500/35 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    placeholder="Type e.g. 450+180+90 or 1200/3"
                    value={calcExpr}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCalcExpr(val);
                      const res = safeEvalCalc(val);
                      if (res !== null && res > 0) setAmount(String(res));
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        applyResult();
                      }
                    }}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                  />
                  <span className="text-xs font-mono-num font-bold text-emerald-400 shrink-0 min-w-[74px] text-right">
                    = {evalResult !== null ? formatINR(evalResult) : '—'}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5 text-xs font-mono-num">
                  {['7', '8', '9', '÷', 'C', '4', '5', '6', '×', 'BKSP', '1', '2', '3', '−', '.', '0', '00', '+', '='].map(
                    (btn) => {
                      const isEquals = btn === '=';
                      const isOp = ['÷', '×', '−', '+'].includes(btn);
                      const isClear = btn === 'C' || btn === 'BKSP';
                      return (
                        <button
                          key={btn}
                          type="button"
                          onClick={() => (isEquals ? applyResult() : pushKey(btn))}
                          className={`py-2 rounded-lg font-semibold transition flex items-center justify-center ${
                            isEquals
                              ? 'col-span-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                              : isOp
                              ? 'bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300'
                              : isClear
                              ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300'
                              : 'bg-orbit-card hover:bg-white/10 text-white border border-white/6'
                          }`}
                        >
                          {btn === 'BKSP' ? <Delete className="w-3.5 h-3.5" /> : isEquals ? '= Apply' : btn}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            );
          })()}

          {/* Transfer Accounts */}
          {type === 'transfer' && (
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                  From Account
                </label>
                <select
                  required
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  className={`w-full px-3 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-sm focus:border-indigo-500 focus:outline-none ${
                    account ? 'text-white' : 'text-slate-400'
                  }`}
                >
                  <option value="" disabled className="bg-orbit-card text-slate-400">
                    Select source account...
                  </option>
                  {accounts.map((a) => (
                    <option key={a} value={a} className="bg-orbit-card text-white">
                      {formatAccountOption(a)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="hidden sm:flex justify-center pt-5 text-slate-500">
                <ArrowRight className="w-4 h-4" />
              </div>
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                  To Account
                </label>
                <select
                  required
                  value={toAccount}
                  onChange={(e) => setToAccount(e.target.value)}
                  className={`w-full px-3 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-sm focus:border-indigo-500 focus:outline-none ${
                    toAccount ? 'text-white' : 'text-slate-400'
                  }`}
                >
                  <option value="" disabled className="bg-orbit-card text-slate-400">
                    Select destination account...
                  </option>
                  {accounts.map((a) => (
                    <option key={a} value={a} className="bg-orbit-card text-white">
                      {formatAccountOption(a)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* LIVE ONE-LINE BALANCE & ENVELOPE PREVIEW (Applies only when you click Save) */}
          {account && computedAccounts.length > 0 && (
            <div
              title="Live preview — applies only when you click Save"
              className="rounded-xl bg-orbit-bg border border-white/10 px-3 py-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[11px]"
            >
              {/* Account Balance (Before → After) */}
              {type === 'transfer' ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num">
                  <span className="inline-flex items-center gap-1">
                    <Wallet className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span className="font-sans text-slate-400 max-w-[95px] truncate">{account}</span>
                    <span className="text-slate-500">{formatINR(livePreview.fromBase, true)}</span>
                    <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                    <span className={`font-bold ${livePreview.fromAfter < 0 ? 'text-rose-400' : 'text-white'}`}>
                      {formatINR(livePreview.fromAfter, true)}
                    </span>
                  </span>
                  {toAccount && (
                    <>
                      <span className="text-slate-600">|</span>
                      {isToCard && toCardBefore && toCardAfter ? (
                        <span className="inline-flex flex-wrap items-center gap-1">
                          <CreditCard className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          <span className="font-sans text-cyan-300 font-semibold">Bill Pay:</span>
                          <span className="text-slate-400">Due {formatINR(toCardBefore.used, true)}</span>
                          <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                          <span className={`font-bold ${toCardAfter.used === 0 ? 'text-emerald-400' : 'text-amber-300'}`}>
                            {toCardAfter.used === 0
                              ? toCardAfter.surplus > 0
                                ? `+${formatINR(toCardAfter.surplus, true)} Surplus`
                                : `${getCurrencySymbol()}0 Cleared!`
                              : `Due ${formatINR(toCardAfter.used, true)}`}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <span className="font-sans text-slate-400 max-w-[95px] truncate">{toAccount}</span>
                          <span className="text-slate-500">{formatINR(livePreview.toBase, true)}</span>
                          <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                          <span className="font-bold text-emerald-400">{formatINR(livePreview.toAfter, true)}</span>
                        </span>
                      )}
                    </>
                  )}
                </div>
              ) : isFromCard && fromCardPreview ? (
                <div className="flex flex-wrap items-center gap-1.5 font-mono-num min-w-0">
                  <CreditCard className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="font-sans text-slate-400">
                    {type === 'income' ? 'Card Refund:' : livePreview.fromBase > 0 ? 'Card Surplus:' : 'Card Used:'}
                  </span>
                  <span className="text-slate-500">
                    {livePreview.fromBase > 0
                      ? `+${formatINR(livePreview.fromBase, true)}`
                      : livePreview.fromBase < 0
                      ? formatINR(Math.abs(livePreview.fromBase), true)
                      : `${getCurrencySymbol()}0`}
                  </span>
                  <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                  <span
                    className={`font-bold ${
                      fromCardPreview.isOverLimit
                        ? 'text-rose-400'
                        : fromCardPreview.used === 0
                        ? 'text-emerald-400'
                        : fromCardPreview.health === 'moderate'
                        ? 'text-amber-300'
                        : 'text-white'
                    }`}
                  >
                    {fromCardPreview.used > 0
                      ? formatINR(fromCardPreview.used, true)
                      : fromCardPreview.surplus > 0
                      ? `+${formatINR(fromCardPreview.surplus, true)}`
                      : `${getCurrencySymbol()}0 Clear`}
                  </span>
                  {fromCardPreview.limit > 0 && (
                    <>
                      <span className="text-slate-500">/ {formatINR(fromCardPreview.limit, true)}</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-emerald-400 font-semibold">
                        Avail {formatINR(fromCardPreview.available, true)} ({fromCardPreview.utilizationPct}%)
                      </span>
                    </>
                  )}
                  {fromCardPreview.isOverLimit && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-sans font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400">
                      <AlertTriangle className="w-3 h-3" /> Over Limit!
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 font-mono-num min-w-0">
                  <Wallet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-slate-400">{formatINR(livePreview.fromBase, true)}</span>
                  <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                  <span
                    className={`font-bold ${
                      livePreview.fromAfter < 0
                        ? 'text-rose-400'
                        : type === 'income'
                        ? 'text-emerald-400'
                        : 'text-white'
                    }`}
                  >
                    {formatINR(livePreview.fromAfter, true)}
                  </span>
                  {livePreview.fromAfter < 0 && type === 'expense' && (
                    <span
                      title={`Drops ${account} below ${getCurrencySymbol()}0 by ${formatINR(Math.abs(livePreview.fromAfter))}`}
                      className="inline-flex items-center gap-0.5 text-[10px] font-sans font-semibold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400"
                    >
                      <AlertTriangle className="w-3 h-3" /> Low
                    </span>
                  )}
                </div>
              )}

              {/* Compact One-Line Pie + Bucket / Category Preview */}
              {type === 'expense' && !splitMode && (
                livePreview.envelopeInfo ? (
                  (() => {
                    const env = livePreview.envelopeInfo;
                    const beforePct = env.budget > 0 ? Math.min(100, (env.spentBefore / env.budget) * 100) : 0;
                    const addedPct =
                      env.budget > 0
                        ? Math.min(100 - beforePct, (livePreview.enteredAmount / env.budget) * 100)
                        : 0;
                    const totalPct = Math.min(100, beforePct + addedPct);
                    const isOver = env.remainingAfter < 0;

                    const radius = 10;
                    const circ = 2 * Math.PI * radius;
                    const beforeLen = (beforePct / 100) * circ;
                    const addedLen = (addedPct / 100) * circ;

                    return (
                      <div
                        title={`${env.label} · Bucket ${formatINR(env.budget)} · Spent ${formatINR(env.spentBefore)} → ${formatINR(env.spentAfter)} · Rem ${isOver ? '-' + formatINR(Math.abs(env.remainingAfter)) : formatINR(env.remainingAfter)}`}
                        className="flex flex-wrap items-center gap-2 border-l border-white/10 pl-3 min-w-0"
                      >
                        {/* Mini Dual-Segment Pie Ring */}
                        <svg className="w-6 h-6 -rotate-90 shrink-0" viewBox="0 0 26 26">
                          <circle
                            cx="13"
                            cy="13"
                            r={radius}
                            fill="none"
                            stroke="rgba(148,163,184,0.2)"
                            strokeWidth="3.5"
                          />
                          {beforeLen > 0 && (
                            <circle
                              cx="13"
                              cy="13"
                              r={radius}
                              fill="none"
                              stroke={env.remainingBefore < 0 ? '#F43F5E' : '#10B981'}
                              strokeWidth="3.5"
                              strokeDasharray={`${beforeLen} ${circ}`}
                              strokeDashoffset={0}
                            />
                          )}
                          {addedLen > 0 && (
                            <circle
                              cx="13"
                              cy="13"
                              r={radius}
                              fill="none"
                              stroke={isOver ? '#FB7185' : '#6366F1'}
                              strokeWidth="3.5"
                              strokeDasharray={`${addedLen} ${circ}`}
                              strokeDashoffset={-beforeLen}
                            />
                          )}
                        </svg>
                        <span className="font-semibold text-slate-200 truncate max-w-[205px]">
                          {env.label}
                          {env.isCrossCardBucket && (
                            <span className="ml-1 text-[9.5px] font-normal text-cyan-400">
                              (via {env.accountName})
                            </span>
                          )}
                        </span>
                        {env.isCrossCardBucket && !bucketAccount && (
                          <button
                            type="button"
                            onClick={() => setBucketAccount('__none__')}
                            title="Keep this spend on the card only without deducting any bucket"
                            className="text-[9.5px] text-slate-400 hover:text-cyan-300 underline cursor-pointer shrink-0"
                          >
                            Card only
                          </button>
                        )}
                        <span className="font-mono-num text-[10px] text-slate-400">
                          {formatINR(env.spentBefore, true)}→<strong className="text-white">{formatINR(env.spentAfter, true)}</strong>/{formatINR(env.budget, true)}
                        </span>
                        <span
                          className={`font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            isOver
                              ? 'bg-rose-500/15 text-rose-400'
                              : 'bg-emerald-500/15 text-emerald-400'
                          }`}
                        >
                          {isOver
                            ? `Over -${formatINR(Math.abs(env.remainingAfter), true)}`
                            : `${Math.round(totalPct)}% · ${formatINR(env.remainingAfter, true)} left`}
                        </span>
                      </div>
                    );
                  })()
                ) : (
                  <div className="flex items-center gap-1.5 border-l border-white/10 pl-3 text-[10px] text-slate-400">
                    <Layers className="w-3 h-3 text-indigo-400 shrink-0" />
                    <span className="truncate max-w-[140px]">
                      {livePreview.chosenCat}
                      {livePreview.chosenSub ? ` › ${livePreview.chosenSub}` : ''}:
                    </span>
                    <span className="font-mono-num">
                      {formatINR(livePreview.monthCatSpentBefore, true)}→
                      <strong className="text-white">{formatINR(livePreview.monthCatSpentAfter, true)}</strong>
                    </span>
                  </div>
                )
              )}
            </div>
          )}

          {/* Only show bucket override when 2+ banks have matching buckets, or user toggled Card Only / explicit override */}
          {isFromCard && type === 'expense' && !splitMode && (livePreview.cardFundingCandidates.length >= 2 || Boolean(bucketAccount)) && (
            <div className="rounded-xl bg-orbit-bg border border-white/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 text-cyan-300 font-semibold">
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  Count Against Bucket
                </span>
                <span className="block text-[10px] text-slate-400">
                  Deducts bucket now · pick your bank when paying the card bill.
                </span>
              </div>
              <select
                aria-label="Count credit card spend against bucket"
                value={bucketAccount}
                onChange={(e) => setBucketAccount(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:border-cyan-400 focus:outline-none max-w-full sm:max-w-[230px]"
              >
                <option value="" className="bg-orbit-card text-white">
                  {livePreview.autoResolvedBucketAcc
                    ? `Auto · ${livePreview.autoResolvedBucketAcc}`
                    : 'Auto (match bucket)'}
                </option>
                {livePreview.cardFundingCandidates.map((cand) => (
                  <option key={cand.account} value={cand.account} className="bg-orbit-card text-white">
                    {cand.account} ({cand.label})
                  </option>
                ))}
                <option value="__none__" className="bg-orbit-card text-white">
                  Card only (skip bucket)
                </option>
              </select>
            </div>
          )}

          {/* Split Rows Editor */}
          {splitMode && type === 'expense' && (
            <div className="space-y-2 p-3 rounded-xl bg-orbit-bg border border-white/8">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                  Split Items
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSplits((prev) => [
                      ...prev,
                      { id: `s_${Date.now()}`, category: categories[0] || 'others', amount: '', note: '' },
                    ])
                  }
                  className="text-[11px] font-semibold text-emerald-400 flex items-center gap-0.5"
                >
                  <Plus className="w-3 h-3" /> Add Split Line
                </button>
              </div>
              {splits.map((row) => (
                <div key={row.id} className="grid grid-cols-12 gap-1.5 items-center">
                  <select
                    value={row.category}
                    onChange={(e) =>
                      setSplits((prev) => prev.map((r) => (r.id === row.id ? { ...r, category: e.target.value } : r)))
                    }
                    className="col-span-5 px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c} className="bg-orbit-card">{c}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    placeholder={`${getCurrencySymbol()}`}
                    value={row.amount}
                    onChange={(e) =>
                      setSplits((prev) => prev.map((r) => (r.id === row.id ? { ...r, amount: e.target.value } : r)))
                    }
                    className="col-span-3 px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Item note"
                    value={row.note}
                    onChange={(e) =>
                      setSplits((prev) => prev.map((r) => (r.id === row.id ? { ...r, note: e.target.value } : r)))
                    }
                    className="col-span-3 px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setSplits((prev) => prev.filter((r) => r.id !== row.id))}
                    className="col-span-1 flex justify-center text-slate-500 hover:text-rose-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Category + Sub-Category Dropdowns (aligned heights, floating popovers, zero overlap) */}
          {type !== 'transfer' && !splitMode && (() => {
            const effectiveParent = addingCategory && customCategory.trim() ? customCategory.trim() : category;
            const availableSubs = subCategoriesMap[effectiveParent] || [];
            const selectedIcon = getCategoryIcon(effectiveParent, type, 'w-4 h-4', customCategoryIcons);

            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 relative">
                {/* Backdrop to close either dropdown on outside click */}
                {(catDropdownOpen || subDropdownOpen) && (
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => {
                      setCatDropdownOpen(false);
                      setSubDropdownOpen(false);
                    }}
                  />
                )}

                {/* Parent Category Dropdown */}
                <div className="space-y-1.5 relative z-30">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Category
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingCategory((v) => !v);
                        setCatDropdownOpen(false);
                        setSubDropdownOpen(false);
                      }}
                      className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-0.5"
                    >
                      <Plus className="w-3 h-3" /> {addingCategory ? 'Pick Existing' : 'New'}
                    </button>
                  </div>

                  {addingCategory ? (
                    <input
                      type="text"
                      autoFocus
                      placeholder="New category (e.g. Food)"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      className="w-full h-[44px] px-3 rounded-xl bg-orbit-bg border border-emerald-500/50 text-sm text-white focus:outline-none"
                    />
                  ) : (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setSubDropdownOpen(false);
                          setCatDropdownOpen((v) => !v);
                        }}
                        className={`w-full h-[44px] px-3 rounded-xl bg-orbit-bg border flex items-center justify-between gap-2 text-sm text-white transition ${
                          catDropdownOpen ? 'border-emerald-500' : 'border-white/10 hover:border-emerald-500/50'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${selectedIcon.bg} ${selectedIcon.text}`}>
                            {selectedIcon.icon}
                          </span>
                          <span className="font-medium truncate">{category}</span>
                        </span>
                        <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition ${catDropdownOpen ? 'rotate-180' : ''}`} />
                      </button>

                      {catDropdownOpen && (
                        <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl bg-orbit-card border border-white/15 shadow-2xl overflow-hidden z-40">
                          <div className="p-2 border-b border-white/8">
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                autoFocus
                                placeholder="Search categories..."
                                value={catSearch}
                                onChange={(e) => setCatSearch(e.target.value)}
                                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white focus:border-emerald-500 focus:outline-none"
                              />
                            </div>
                          </div>
                          <div className="max-h-52 overflow-y-auto p-1.5 space-y-0.5">
                            {filteredCategories.map((c) => {
                              const active = category === c;
                              const iconStyle = getCategoryIcon(c, type, 'w-3.5 h-3.5', customCategoryIcons);
                              return (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => {
                                    markCategoryManuallyPicked();
                                    setCategory(c);
                                    setSubCategory('');
                                    setAddingSubCategory(false);
                                    setCatDropdownOpen(false);
                                    setCatSearch('');
                                  }}
                                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-left transition ${
                                    active
                                      ? 'bg-emerald-500/15 text-emerald-400 font-semibold'
                                      : 'text-slate-200 hover:bg-white/5'
                                  }`}
                                >
                                  <span className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                                    {iconStyle.icon}
                                  </span>
                                  <span className="truncate">{c}</span>
                                </button>
                              );
                            })}
                            {filteredCategories.length === 0 && (
                              <p className="text-[11px] text-slate-500 text-center py-3">No matching categories</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Sub-Category Dropdown (matching custom popover style & height) */}
                <div className="space-y-1.5 relative z-30">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Sub-Category <span className="text-slate-500 normal-case">(optional)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingSubCategory((v) => !v);
                        setCatDropdownOpen(false);
                        setSubDropdownOpen(false);
                      }}
                      className="text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-0.5"
                    >
                      <Plus className="w-3 h-3" /> {addingSubCategory ? 'Select' : 'New Sub'}
                    </button>
                  </div>

                  {addingSubCategory ? (
                    <input
                      type="text"
                      autoFocus
                      placeholder={`e.g. Milk, Grocery under ${effectiveParent}`}
                      value={customSubCategory}
                      onChange={(e) => setCustomSubCategory(e.target.value)}
                      className="w-full h-[44px] px-3 rounded-xl bg-orbit-bg border border-indigo-500/50 text-sm text-white focus:outline-none"
                    />
                  ) : (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setCatDropdownOpen(false);
                          setSubDropdownOpen((v) => !v);
                        }}
                        className={`w-full h-[44px] px-3 rounded-xl bg-orbit-bg border flex items-center justify-between gap-2 text-sm transition ${
                          subDropdownOpen
                            ? 'border-indigo-500 text-white'
                            : 'border-white/10 hover:border-indigo-500/50 text-white'
                        }`}
                      >
                        <span className={`truncate ${subCategory ? 'font-medium text-white' : 'text-slate-400'}`}>
                          {subCategory || `General (${effectiveParent})`}
                        </span>
                        <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition ${subDropdownOpen ? 'rotate-180' : ''}`} />
                      </button>

                      {subDropdownOpen && (
                        <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl bg-orbit-card border border-white/15 shadow-2xl overflow-hidden z-40">
                          <div className="max-h-52 overflow-y-auto p-1.5 space-y-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                markCategoryManuallyPicked();
                                setSubCategory('');
                                setSubDropdownOpen(false);
                              }}
                              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs text-left transition ${
                                !subCategory
                                  ? 'bg-indigo-500/15 text-indigo-300 font-semibold'
                                  : 'text-slate-300 hover:bg-white/5'
                              }`}
                            >
                              <span>General ({effectiveParent})</span>
                            </button>
                            {availableSubs.map((sub) => {
                              const active = subCategory === sub;
                              return (
                                <button
                                  key={sub}
                                  type="button"
                                  onClick={() => {
                                    markCategoryManuallyPicked();
                                    setSubCategory(sub);
                                    setSubDropdownOpen(false);
                                  }}
                                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs text-left transition ${
                                    active
                                      ? 'bg-indigo-500/15 text-indigo-300 font-semibold'
                                      : 'text-slate-200 hover:bg-white/5'
                                  }`}
                                >
                                  <span className="truncate">{sub}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Split Date & Time Picker */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Date & Time
              </label>
              <button
                type="button"
                onClick={handleSetNow}
                className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium"
              >
                Set to Now
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  required
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none cursor-pointer"
                />
              </div>
              <div className="relative">
                <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="time"
                  required
                  value={timeStr}
                  onChange={(e) => setTimeStr(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-orbit-bg border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Notes + Compact Icon Tools (Scan Bill · Paste Text · Pick Grocery · Add Row) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Notes{lineItems.length > 0 ? ` · ${lineItems.length} item${lineItems.length === 1 ? '' : 's'}` : ''}
              </label>
              {type !== 'transfer' && !splitMode && (
                <div className="flex items-center gap-1">
                  {hasGeminiKey && (notes.trim().length >= 3 || lineItems.some((r) => r.name.trim().length >= 2)) && (
                    <button
                      type="button"
                      disabled={geminiCatBusy}
                      onClick={() => void askGeminiCategory()}
                      aria-label="Ask AI to classify category"
                      title="Ask Gemini AI to classify Category & Sub-Category from your history"
                      className="orbit-tap h-7 px-2 rounded-lg bg-orbit-bg border border-indigo-500/35 hover:border-indigo-500/60 text-indigo-300 flex items-center gap-1 text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {geminiCatBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                      AI
                    </button>
                  )}
                  {type === 'expense' && (
                  <>
                  <input
                    ref={billFileRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setBillScanning(true);
                      setItemsFeedback(null);
                      try {
                        const compressed = await compressImageFileToDataUrl(file, {
                          maxDim: 1280,
                          quality: 0.82,
                          preferWebP: false,
                        });
                        const res = await scanBillImageWithGemini(compressed.dataUrl);
                        const next = [...lineItems.filter((r) => r.name.trim() || r.price !== 0), ...res.items];
                        setLineItems(next);
                        if (!notes.trim()) {
                          const noteBits = [res.merchant, res.orderId ? `Order ${res.orderId}` : ''].filter(Boolean);
                          if (noteBits.length > 0) setNotes(noteBits.join(' · '));
                        }
                        if (res.date && !editing) setDateStr(res.date);
                        const sum = computeItemsTotal(next);
                        const preferredTotal = res.total && res.total > 0 ? res.total : sum;
                        if (preferredTotal > 0 && evaluatedAmount <= 0) {
                          setAmount(String(preferredTotal));
                          if (showCalc) setCalcExpr(String(preferredTotal));
                        }
                        const chargeCnt = res.chargeCount ?? 0;
                        const prodCnt = Math.max(0, res.items.length - chargeCnt);
                        const mismatch =
                          res.total && res.total > 0 && Math.abs(sum - res.total) > 0.5
                            ? ` (bill total ₹${res.total} vs rows ₹${sum})`
                            : '';
                        setItemsFeedback({
                          tone: mismatch ? 'err' : 'ok',
                          msg: `Scanned ${prodCnt} item${prodCnt === 1 ? '' : 's'}${chargeCnt > 0 ? ` + ${chargeCnt} charge${chargeCnt === 1 ? '' : 's'}` : ''}${res.merchant ? ` from ${res.merchant}` : res.orderId ? ` · Order ${res.orderId}` : ''}${mismatch}`,
                        });
                      } catch (err) {
                        setItemsFeedback({
                          tone: 'err',
                          msg: err instanceof Error ? err.message : 'Could not scan bill photo.',
                        });
                      } finally {
                        setBillScanning(false);
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={billScanning}
                    onClick={() => billFileRef.current?.click()}
                    aria-label="Scan bill photo"
                    title="Scan bill photo"
                    className="orbit-tap w-7 h-7 rounded-lg bg-orbit-bg border border-white/10 hover:border-emerald-500/45 text-emerald-400 flex items-center justify-center cursor-pointer disabled:opacity-50"
                  >
                    {billScanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setItemsPickerOpen(false);
                      setItemsPasteOpen((v) => !v);
                    }}
                    aria-label="Paste bill text"
                    title="Paste bill text (offline)"
                    className={`orbit-tap w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer ${
                      itemsPasteOpen
                        ? 'bg-indigo-500/20 border-indigo-500/45 text-indigo-300'
                        : 'bg-orbit-bg border-white/10 text-slate-300 hover:border-indigo-500/40 hover:text-indigo-300'
                    }`}
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                  </button>
                  {profileId && (
                    <button
                      type="button"
                      onClick={() => {
                        setItemsPasteOpen(false);
                        setItemsPickerOpen((v) => !v);
                      }}
                      aria-label="Pick Grocery items"
                      title="Pick Grocery items (loads empty qty & price)"
                      className={`orbit-tap w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer ${
                        itemsPickerOpen
                          ? 'bg-amber-500/20 border-amber-500/45 text-amber-300'
                          : 'bg-orbit-bg border-white/10 text-amber-300 hover:border-amber-500/45'
                      }`}
                    >
                      <ShoppingBasket className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setLineItems((prev) => [
                        ...prev,
                        { id: makeLineItemId(), name: '', qtyValue: undefined, qtyUnit: 'kg', price: 0 },
                      ])
                    }
                    aria-label="Add item row"
                    title="Add empty item row"
                    className="orbit-tap w-7 h-7 rounded-lg bg-orbit-bg border border-white/10 hover:border-emerald-500/45 text-slate-200 hover:text-emerald-300 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  </>
                  )}
                </div>
              )}
            </div>
            <textarea
              rows={2}
              placeholder={
                lineItems.length > 0
                  ? 'Optional merchant note (item breakdown auto-attached)...'
                  : 'Optional description or breakdown...'
              }
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-sm text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none resize-none"
            />
            {type !== 'transfer' && !splitMode && (autoAppliedInfo || catPrediction.best || geminiCatErr) && (() => {
              const best = catPrediction.best;
              const bestMatchesCurrent = Boolean(
                best &&
                best.category.toLowerCase() === category.toLowerCase() &&
                (best.subCategory || '').toLowerCase() === subCategory.toLowerCase()
              );
              const altChips = [
                ...(autoAppliedInfo ? catPrediction.alternatives : bestMatchesCurrent ? catPrediction.alternatives : [best, ...catPrediction.alternatives]),
              ]
                .filter(
                  (x): x is NonNullable<typeof x> =>
                    Boolean(x) &&
                    !(x!.category.toLowerCase() === category.toLowerCase() && (x!.subCategory || '').toLowerCase() === subCategory.toLowerCase()) &&
                    !(x!.category.toLowerCase() === category.toLowerCase() && !x!.subCategory && Boolean(subCategory))
                )
                .slice(0, 2);

              if (!autoAppliedInfo && altChips.length === 0 && !geminiCatErr) return null;

              return (
                <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px]">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  {autoAppliedInfo ? (
                    <>
                      <span className="text-slate-200 font-medium truncate">
                        Auto-set:{' '}
                        <strong className="text-emerald-300">
                          {autoAppliedInfo.category}
                          {autoAppliedInfo.subCategory ? ` › ${autoAppliedInfo.subCategory}` : ''}
                        </strong>
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {autoAppliedInfo.source === 'gemini'
                          ? 'Gemini'
                          : autoAppliedInfo.hits
                          ? `${autoAppliedInfo.hits} past txn${autoAppliedInfo.hits === 1 ? '' : 's'}`
                          : 'Keyword'}
                      </span>
                      <button
                        type="button"
                        onClick={undoAutoCategory}
                        className="ml-auto inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/8 hover:bg-white/12 text-[10px] font-semibold text-slate-200 cursor-pointer"
                      >
                        <Undo2 className="w-3 h-3" /> Undo
                      </button>
                    </>
                  ) : (
                    !geminiCatErr && <span className="text-slate-300 font-medium">Suggested:</span>
                  )}
                  {altChips.map((chip) => (
                    <button
                      key={`${chip.category}::${chip.subCategory || ''}`}
                      type="button"
                      onClick={() => applyCategorySuggestion(chip)}
                      title={chip.reason}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-orbit-card border border-white/12 hover:border-emerald-500/50 text-[10.5px] font-semibold text-slate-200 cursor-pointer transition"
                    >
                      <span>
                        {chip.category}
                        {chip.subCategory ? ` › ${chip.subCategory}` : ''}
                      </span>
                      {chip.hits ? <span className="text-[10px] font-mono-num text-emerald-400">({chip.hits}×)</span> : null}
                    </button>
                  ))}
                  {geminiCatErr && (
                    <span className="text-[10.5px] text-rose-400">{geminiCatErr}</span>
                  )}
                </div>
              );
            })()}
            {type === 'expense' && !splitMode && (
              <TransactionItemsEditor
                profileId={profileId}
                items={lineItems}
                pantrySuggestions={pantrySuggestions}
                enteredAmount={evaluatedAmount}
                pasteOpen={itemsPasteOpen}
                pickerOpen={itemsPickerOpen}
                syncToGrocery={syncToGrocery}
                syncRowIds={syncRowIds}
                syncTargets={syncTargets}
                feedback={itemsFeedback}
                onSetPasteOpen={setItemsPasteOpen}
                onSetPickerOpen={setItemsPickerOpen}
                onSetFeedback={setItemsFeedback}
                onChangeItems={setLineItems}
                onApplyTotalToAmount={(total) => {
                  const val = String(Math.round(total * 100) / 100);
                  setAmount(val);
                  if (showCalc) setCalcExpr(val);
                }}
                onChangeSyncToGrocery={setSyncToGrocery}
                onChangeSyncRowIds={setSyncRowIds}
                onChangeSyncTargets={setSyncTargets}
              />
            )}
          </div>

          {type === 'transfer' && account === toAccount && (
            <p className="text-xs text-rose-400">Source and destination accounts must be different.</p>
          )}

          <div className="flex items-center justify-between pt-2">
            {editing && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(editing.id);
                  onClose();
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-400 hover:bg-rose-500/10 transition"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-white/5 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={type === 'transfer' && account === toAccount}
                className="px-5 py-2 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 transition"
              >
                {editing ? 'Save Changes' : splitMode ? 'Save Split Entries' : 'Add Transaction'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
