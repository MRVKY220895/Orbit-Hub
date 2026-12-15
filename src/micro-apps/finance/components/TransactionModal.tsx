import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ArrowRight,
  Trash2,
  Plus,
  Search,
  Calendar,
  Clock,
  Split,
  Wallet,
  Layers,
  AlertTriangle,
  Calculator,
  Delete,
  ChevronDown,
} from 'lucide-react';
import { formatDisplayTime } from '../csvCodec';
import { getCategoryIcon } from '../icons';
import {
  computeEnvelopeMonthStatus,
  doesTransactionMatchEnvelope,
  formatINR,
  getMonthKey,
  type ComputedAccount,
} from '../store';
import type {
  CategoryBudget,
  CustomIconConfig,
  PaydayPlan,
  Transaction,
  TransactionType,
} from '../types';

interface SplitRow {
  id: string;
  category: string;
  amount: string;
  note: string;
}

interface TransactionModalProps {
  isOpen: boolean;
  editing: Transaction | null;
  accounts: string[];
  computedAccounts?: ComputedAccount[];
  allTransactions?: Transaction[];
  paydayPlan?: PaydayPlan;
  budgets?: CategoryBudget[];
  categories: string[];
  subCategoriesMap?: Record<string, string[]>;
  customCategoryIcons?: Record<string, CustomIconConfig>;
  defaultType?: TransactionType;
  defaultCategory?: string;
  defaultAccount?: string;
  onClose: () => void;
  onSave: (txns: Transaction[], newCategory?: string, newSubCategory?: { parent: string; name: string }) => void;
  onDelete?: (id: string) => void;
}

function toDatePart(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toTimePart(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Safe basic arithmetic evaluator for quick calculator expressions like "450+180*2" */
function safeEvalCalc(expr: string): number | null {
  const cleaned = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s+/g, '');
  if (!cleaned || !/^[0-9.+\-*/()]+$/.test(cleaned)) return null;
  try {
    // Tokenize numbers and operators (+, -, *, /)
    const tokens = cleaned.match(/(\d+\.?\d*|\.\d+|[+\-*/])/g);
    if (!tokens || tokens.length === 0) return null;
    // Pass 1: handle * and /
    const stack: (number | string)[] = [];
    let i = 0;
    while (i < tokens.length) {
      const tok = tokens[i];
      if ((tok === '*' || tok === '/') && stack.length > 0 && i + 1 < tokens.length) {
        const prev = Number(stack.pop());
        const next = Number(tokens[i + 1]);
        if (Number.isNaN(prev) || Number.isNaN(next)) return null;
        if (tok === '/' && next === 0) return null;
        stack.push(tok === '*' ? prev * next : prev / next);
        i += 2;
      } else {
        stack.push(tok === '+' || tok === '-' ? tok : Number(tok));
        i += 1;
      }
    }
    // Pass 2: handle + and -
    let result = Number(stack[0]);
    if (Number.isNaN(result)) return null;
    for (let j = 1; j < stack.length; j += 2) {
      const op = stack[j];
      const val = Number(stack[j + 1]);
      if (Number.isNaN(val)) return null;
      if (op === '+') result += val;
      else if (op === '-') result -= val;
    }
    if (!Number.isFinite(result)) return null;
    return Math.round(result * 100) / 100;
  } catch {
    return null;
  }
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  editing,
  accounts,
  computedAccounts = [],
  allTransactions = [],
  paydayPlan,
  budgets = [],
  categories,
  subCategoriesMap = {},
  customCategoryIcons,
  defaultType = 'expense',
  defaultCategory,
  defaultAccount,
  onClose,
  onSave,
  onDelete,
}) => {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [amount, setAmount] = useState('');
  const [account, setAccount] = useState('');
  const [toAccount, setToAccount] = useState('');
  const [category, setCategory] = useState(categories[0] || 'others');
  const [subCategory, setSubCategory] = useState('');
  const [addingSubCategory, setAddingSubCategory] = useState(false);
  const [customSubCategory, setCustomSubCategory] = useState('');
  const [catSearch, setCatSearch] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [dateStr, setDateStr] = useState(toDatePart(new Date()));
  const [timeStr, setTimeStr] = useState(toTimePart(new Date()));
  const [notes, setNotes] = useState('');
  const [splitMode, setSplitMode] = useState(false);
  const [splits, setSplits] = useState<SplitRow[]>([]);
  const [showCalc, setShowCalc] = useState(false);
  const [calcExpr, setCalcExpr] = useState('');
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [subDropdownOpen, setSubDropdownOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSplitMode(false);
    setSplits([]);
    setShowCalc(false);
    setCalcExpr('');
    setCatDropdownOpen(false);
    setSubDropdownOpen(false);
    if (editing) {
      const d = new Date(editing.timestamp);
      setType(editing.type);
      setAmount(String(editing.amount));
      setAccount(editing.account || accounts[0] || '');
      setToAccount(editing.toAccount || accounts[1] || accounts[0] || '');
      setCategory(editing.category || categories[0] || 'others');
      setSubCategory(editing.subCategory || '');
      setAddingSubCategory(false);
      setCustomSubCategory('');
      setDateStr(toDatePart(d));
      setTimeStr(toTimePart(d));
      setNotes(editing.notes || '');
      setAddingCategory(false);
      setCustomCategory('');
      setCatSearch('');
    } else {
      const now = new Date();
      setType(defaultType);
      setAmount('');
      setAccount('');
      setToAccount('');
      setCategory(
        defaultCategory && categories.includes(defaultCategory)
          ? defaultCategory
          : defaultType === 'income'
          ? 'Salary'
          : categories[0] || 'others'
      );
      setSubCategory('');
      setAddingSubCategory(false);
      setCustomSubCategory('');
      setDateStr(toDatePart(now));
      setTimeStr(toTimePart(now));
      setNotes('');
      setAddingCategory(false);
      setCustomCategory('');
      setCatSearch('');
    }
  }, [isOpen, editing, defaultType, defaultCategory, defaultAccount, accounts, categories]);

  const filteredCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.toLowerCase().includes(q));
  }, [categories, catSearch]);

  const accountBalanceMap = useMemo(
    () => new Map(computedAccounts.map((a) => [a.name, a.balance])),
    [computedAccounts]
  );

  const amountIsExpr = /[+\-*/×÷−]/.test(amount.trim());
  const evaluatedAmount = useMemo(() => {
    const trimmed = amount.trim();
    if (!trimmed) return 0;
    if (/[+\-*/×÷−]/.test(trimmed)) {
      const res = safeEvalCalc(trimmed);
      return res !== null && res > 0 ? res : 0;
    }
    const n = parseFloat(trimmed);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [amount]);

  // Pure non-destructive real-time preview (never mutates DB until Save)
  const livePreview = useMemo(() => {
    const splitSum = splits.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);
    const enteredAmount =
      splitMode && type === 'expense' && !editing ? splitSum : evaluatedAmount;

    // Baseline balances (if editing an existing txn, undo its previous effect first)
    const getBaseBal = (accName: string) => {
      let bal = accountBalanceMap.get(accName) ?? 0;
      if (editing) {
        if (editing.type === 'expense' && editing.account === accName) bal += editing.amount;
        else if (editing.type === 'income' && editing.account === accName) bal -= editing.amount;
        else if (editing.type === 'transfer') {
          if (editing.account === accName) bal += editing.amount;
          if (editing.toAccount === accName) bal -= editing.amount;
        }
      }
      return Math.round(bal * 100) / 100;
    };

    const fromBase = getBaseBal(account);
    const fromAfter =
      type === 'expense' || type === 'transfer'
        ? Math.round((fromBase - enteredAmount) * 100) / 100
        : Math.round((fromBase + enteredAmount) * 100) / 100;

    const toBase = type === 'transfer' ? getBaseBal(toAccount) : 0;
    const toAfter = type === 'transfer' ? Math.round((toBase + enteredAmount) * 100) / 100 : 0;

    // Envelope & Category monthly insight (for expenses)
    const txnMonth = dateStr && dateStr.length >= 7 ? dateStr.slice(0, 7) : getMonthKey(new Date().toISOString());
    const chosenCat =
      addingCategory && customCategory.trim() ? customCategory.trim() : category || 'others';
    const chosenSub =
      addingSubCategory && customSubCategory.trim() ? customSubCategory.trim() : subCategory.trim();

    const baselineTxns = editing
      ? allTransactions.filter((t) => t.id !== editing.id)
      : allTransactions;

    let envelopeInfo: {
      label: string;
      accountName: string;
      budget: number;
      spentBefore: number;
      spentAfter: number;
      remainingBefore: number;
      remainingAfter: number;
      isCapFallback?: boolean;
    } | null = null;

    let monthCatSpentBefore = 0;
    if (type === 'expense' && !splitMode) {
      for (const t of baselineTxns) {
        if (t.deletedAt || t.type !== 'expense') continue;
        if (getMonthKey(t.timestamp) !== txnMonth) continue;
        if (t.category.toLowerCase() === chosenCat.toLowerCase()) {
          if (!chosenSub || (t.subCategory || '').toLowerCase() === chosenSub.toLowerCase()) {
            monthCatSpentBefore += t.amount;
          }
        }
      }
      monthCatSpentBefore = Math.round(monthCatSpentBefore * 100) / 100;

      const virtualTxn = {
        account,
        type: 'expense',
        category: chosenCat,
        subCategory: chosenSub || undefined,
      };
      const matchedEnv =
        paydayPlan?.envelopes.find((e) => Boolean(e.subCategory) && doesTransactionMatchEnvelope(virtualTxn, e)) ||
        paydayPlan?.envelopes.find((e) => doesTransactionMatchEnvelope(virtualTxn, e));

      if (matchedEnv && paydayPlan) {
        const st = computeEnvelopeMonthStatus(paydayPlan, matchedEnv.id, txnMonth, baselineTxns);
        const totalBudget = Math.round((st.allocated + st.carryIn) * 100) / 100;
        const spentBefore = Math.round(st.spent * 100) / 100;
        const spentAfter = Math.round((spentBefore + enteredAmount) * 100) / 100;
        envelopeInfo = {
          label: matchedEnv.label,
          accountName: matchedEnv.account,
          budget: totalBudget,
          spentBefore,
          spentAfter,
          remainingBefore: Math.round((totalBudget - spentBefore) * 100) / 100,
          remainingAfter: Math.round((totalBudget - spentAfter) * 100) / 100,
        };
      } else {
        const matchedCap = budgets.find(
          (b) => b.category.toLowerCase() === chosenCat.toLowerCase()
        );
        if (matchedCap && matchedCap.monthlyLimit > 0) {
          const spentAfter = Math.round((monthCatSpentBefore + enteredAmount) * 100) / 100;
          envelopeInfo = {
            label: `${matchedCap.category} Monthly Cap`,
            accountName: account,
            budget: matchedCap.monthlyLimit,
            spentBefore: monthCatSpentBefore,
            spentAfter,
            remainingBefore: Math.round((matchedCap.monthlyLimit - monthCatSpentBefore) * 100) / 100,
            remainingAfter: Math.round((matchedCap.monthlyLimit - spentAfter) * 100) / 100,
            isCapFallback: true,
          };
        }
      }
    }

    return {
      enteredAmount,
      fromBase,
      fromAfter,
      toBase,
      toAfter,
      chosenCat,
      chosenSub,
      txnMonth,
      monthCatSpentBefore,
      monthCatSpentAfter: Math.round((monthCatSpentBefore + enteredAmount) * 100) / 100,
      envelopeInfo,
    };
  }, [
    evaluatedAmount,
    splits,
    splitMode,
    type,
    editing,
    account,
    toAccount,
    category,
    subCategory,
    addingCategory,
    customCategory,
    addingSubCategory,
    customSubCategory,
    dateStr,
    accountBalanceMap,
    allTransactions,
    paydayPlan,
    budgets,
  ]);

  if (!isOpen) return null;

  const handleSetNow = () => {
    const now = new Date();
    setDateStr(toDatePart(now));
    setTimeStr(toTimePart(now));
  };

  const enableSplitMode = () => {
    setSplitMode(true);
    setSplits([
      { id: 's1', category: category || categories[0] || 'others', amount: amount || '', note: '' },
      { id: 's2', category: categories[1] || categories[0] || 'others', amount: '', note: '' },
    ]);
  };

  const splitTotal = splits.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    if (type === 'transfer' && (!toAccount || toAccount === account)) return;

    const finalDate = new Date(`${dateStr}T${timeStr || '12:00'}:00`);
    const safeDate = Number.isNaN(finalDate.getTime()) ? new Date() : finalDate;
    const nowIso = new Date().toISOString();

    // Split Transaction submission
    if (splitMode && type === 'expense' && !editing) {
      const validSplits = splits.filter((r) => (parseFloat(r.amount) || 0) > 0);
      if (validSplits.length === 0) return;
      const batch: Transaction[] = validSplits.map((r, idx) => ({
        id: `txn_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: safeDate.toISOString(),
        displayTime: formatDisplayTime(safeDate),
        type: 'expense',
        amount: Math.round((parseFloat(r.amount) || 0) * 100) / 100,
        category: r.category,
        account,
        notes: [r.note.trim(), notes.trim()].filter(Boolean).join(' · '),
        updatedAt: nowIso,
      }));
      onSave(batch);
      onClose();
      return;
    }

    const numeric = evaluatedAmount;
    if (!Number.isFinite(numeric) || numeric <= 0) return;

    const chosenCat =
      type === 'transfer'
        ? 'Transfer'
        : addingCategory && customCategory.trim()
        ? customCategory.trim()
        : category || 'others';

    const chosenSub =
      type === 'transfer'
        ? undefined
        : addingSubCategory && customSubCategory.trim()
        ? customSubCategory.trim()
        : subCategory.trim() || undefined;

    const txn: Transaction = {
      id: editing?.id || `txn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: safeDate.toISOString(),
      displayTime: formatDisplayTime(safeDate),
      type,
      amount: Math.round(numeric * 100) / 100,
      category: chosenCat,
      subCategory: chosenSub,
      account,
      toAccount: type === 'transfer' ? toAccount : undefined,
      notes: notes.trim(),
      updatedAt: nowIso,
    };

    onSave(
      [txn],
      addingCategory && customCategory.trim() ? customCategory.trim() : undefined,
      addingSubCategory && customSubCategory.trim()
        ? { parent: chosenCat, name: customSubCategory.trim() }
        : undefined
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl bg-[#12151E] border border-white/10 shadow-2xl overflow-hidden">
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
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#0B0D12] border border-white/6">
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
                    ₹
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    autoFocus
                    placeholder="0.00 or 90+58"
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
                    className={`w-full pl-8 ${amountIsExpr ? 'pr-24' : 'pr-3'} py-2.5 rounded-xl bg-[#0B0D12] border border-white/10 focus:border-emerald-500/60 focus:outline-none text-xl font-bold font-mono-num text-white placeholder:text-slate-600`}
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
                <div className="px-3.5 py-2.5 rounded-xl bg-[#0B0D12] border border-indigo-500/30 text-xl font-bold font-mono-num text-indigo-300">
                  ₹{splitTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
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
                  className={`w-full px-3 py-3 rounded-xl bg-[#0B0D12] border border-white/10 text-sm focus:border-emerald-500 focus:outline-none ${
                    account ? 'text-white' : 'text-slate-400'
                  }`}
                >
                  <option value="" disabled className="bg-[#12151E] text-slate-400">
                    Select account...
                  </option>
                  {accounts.map((a) => {
                    const bal = accountBalanceMap.get(a);
                    return (
                      <option key={a} value={a} className="bg-[#12151E] text-white">
                        {bal !== undefined ? `${a} (${formatINR(bal)})` : a}
                      </option>
                    );
                  })}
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
              <div className="rounded-xl bg-[#0B0D12] border border-emerald-500/35 p-3 space-y-2.5">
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
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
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
                              : 'bg-[#12151E] hover:bg-white/10 text-white border border-white/6'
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
                  className={`w-full px-3 py-2.5 rounded-xl bg-[#0B0D12] border border-white/10 text-sm focus:border-indigo-500 focus:outline-none ${
                    account ? 'text-white' : 'text-slate-400'
                  }`}
                >
                  <option value="" disabled className="bg-[#12151E] text-slate-400">
                    Select source account...
                  </option>
                  {accounts.map((a) => {
                    const bal = accountBalanceMap.get(a);
                    return (
                      <option key={a} value={a} className="bg-[#12151E] text-white">
                        {bal !== undefined ? `${a} (${formatINR(bal)})` : a}
                      </option>
                    );
                  })}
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
                  className={`w-full px-3 py-2.5 rounded-xl bg-[#0B0D12] border border-white/10 text-sm focus:border-indigo-500 focus:outline-none ${
                    toAccount ? 'text-white' : 'text-slate-400'
                  }`}
                >
                  <option value="" disabled className="bg-[#12151E] text-slate-400">
                    Select destination account...
                  </option>
                  {accounts.map((a) => {
                    const bal = accountBalanceMap.get(a);
                    return (
                      <option key={a} value={a} className="bg-[#12151E] text-white">
                        {bal !== undefined ? `${a} (${formatINR(bal)})` : a}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
          )}

          {/* LIVE ONE-LINE BALANCE & ENVELOPE PREVIEW (Applies only when you click Save) */}
          {account && computedAccounts.length > 0 && (
            <div
              title="Live preview — applies only when you click Save"
              className="rounded-xl bg-[#0B0D12] border border-white/10 px-3 py-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[11px]"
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
                      <span className="inline-flex items-center gap-1">
                        <span className="font-sans text-slate-400 max-w-[95px] truncate">{toAccount}</span>
                        <span className="text-slate-500">{formatINR(livePreview.toBase, true)}</span>
                        <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                        <span className="font-bold text-emerald-400">{formatINR(livePreview.toAfter, true)}</span>
                      </span>
                    </>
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
                      title={`Drops ${account} below ₹0 by ${formatINR(Math.abs(livePreview.fromAfter))}`}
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
                        <span className="font-semibold text-slate-200 truncate max-w-[105px]">
                          {env.label}
                        </span>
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

          {/* Split Rows Editor */}
          {splitMode && type === 'expense' && (
            <div className="space-y-2 p-3 rounded-xl bg-[#0B0D12] border border-white/8">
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
                    className="col-span-5 px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c} className="bg-[#12151E]">{c}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="₹"
                    value={row.amount}
                    onChange={(e) =>
                      setSplits((prev) => prev.map((r) => (r.id === row.id ? { ...r, amount: e.target.value } : r)))
                    }
                    className="col-span-3 px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Item note"
                    value={row.note}
                    onChange={(e) =>
                      setSplits((prev) => prev.map((r) => (r.id === row.id ? { ...r, note: e.target.value } : r)))
                    }
                    className="col-span-3 px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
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
                      className="w-full h-[44px] px-3 rounded-xl bg-[#0B0D12] border border-emerald-500/50 text-sm text-white focus:outline-none"
                    />
                  ) : (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setSubDropdownOpen(false);
                          setCatDropdownOpen((v) => !v);
                        }}
                        className={`w-full h-[44px] px-3 rounded-xl bg-[#0B0D12] border flex items-center justify-between gap-2 text-sm text-white transition ${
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
                        <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl bg-[#12151E] border border-white/15 shadow-2xl overflow-hidden z-40">
                          <div className="p-2 border-b border-white/8">
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                autoFocus
                                placeholder="Search categories..."
                                value={catSearch}
                                onChange={(e) => setCatSearch(e.target.value)}
                                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-white/10 text-xs text-white focus:border-emerald-500 focus:outline-none"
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
                      className="w-full h-[44px] px-3 rounded-xl bg-[#0B0D12] border border-indigo-500/50 text-sm text-white focus:outline-none"
                    />
                  ) : (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setCatDropdownOpen(false);
                          setSubDropdownOpen((v) => !v);
                        }}
                        className={`w-full h-[44px] px-3 rounded-xl bg-[#0B0D12] border flex items-center justify-between gap-2 text-sm transition ${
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
                        <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl bg-[#12151E] border border-white/15 shadow-2xl overflow-hidden z-40">
                          <div className="max-h-52 overflow-y-auto p-1.5 space-y-0.5">
                            <button
                              type="button"
                              onClick={() => {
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
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none cursor-pointer"
                />
              </div>
              <div className="relative">
                <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="time"
                  required
                  value={timeStr}
                  onChange={(e) => setTimeStr(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white focus:border-emerald-500 focus:outline-none cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              placeholder="Optional description or breakdown..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-sm text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none resize-none"
            />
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
