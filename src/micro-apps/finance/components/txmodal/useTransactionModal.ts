import React, { useState, useEffect, useMemo, useRef } from 'react';
import { formatDisplayTime } from '../../csvCodec';
import { formatItemsSummaryLine, loadGroceryPantryList } from '../../billItems';
import { loadOrbisAiConfig } from '../../../../core/orbis/geminiEngine';
import {
  predictTransactionCategory,
  suggestCategoryWithGemini,
  type CategorySuggestion,
} from '../../smartCategorize';
import { buildCreditCardNameSet, computeEnvelopeMonthStatus, getMonthKey, isCreditCardName, resolveEnvelopeForTransaction } from '../../store';
import type { ComputedAccount } from '../../store';
import type { GroceryPantryItem } from '../../../tasks/types';
import type { CategoryBudget, CustomIconConfig, PaydayPlan, Transaction, TransactionLineItem, TransactionType } from '../../types';
import { safeEvalCalc, toDatePart, toTimePart } from './txModalMeta';

export interface SplitRow {
  id: string;
  category: string;
  amount: string;
  note: string;
}

export interface TransactionModalProps {
  isOpen: boolean;
  profileId?: string;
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
  onSave: (
    txns: Transaction[],
    newCategory?: string,
    newSubCategory?: { parent: string; name: string },
    options?: { syncGroceryIds?: string[]; syncTargets?: Record<string, string> }
  ) => void;
  onDelete?: (id: string) => void;
}

export function useTransactionModal({ isOpen, profileId, editing, accounts, computedAccounts = [], allTransactions = [], paydayPlan, budgets = [], categories, subCategoriesMap = {}, customCategoryIcons, defaultType = 'expense', defaultCategory, defaultAccount, onClose, onSave, onDelete }: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [amount, setAmount] = useState('');
  const [account, setAccount] = useState('');
  const [toAccount, setToAccount] = useState('');
  const [bucketAccount, setBucketAccount] = useState('');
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
  const [lineItems, setLineItems] = useState<TransactionLineItem[]>([]);
  const [syncToGrocery, setSyncToGrocery] = useState(false);
  const [syncRowIds, setSyncRowIds] = useState<string[]>([]);
  const [syncTargets, setSyncTargets] = useState<Record<string, string>>({});
  const [itemsPasteOpen, setItemsPasteOpen] = useState(false);
  const [itemsPickerOpen, setItemsPickerOpen] = useState(false);
  const [itemsFeedback, setItemsFeedback] = useState<{ tone: 'ok' | 'err'; msg: string } | null>(null);
  const [pantrySuggestions, setPantrySuggestions] = useState<GroceryPantryItem[]>([]);
  const [splitMode, setSplitMode] = useState(false);
  const [splits, setSplits] = useState<SplitRow[]>([]);
  const [showCalc, setShowCalc] = useState(false);
  const [calcExpr, setCalcExpr] = useState('');
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [subDropdownOpen, setSubDropdownOpen] = useState(false);
  const [catPrediction, setCatPrediction] = useState<{ best: CategorySuggestion | null; alternatives: CategorySuggestion[] }>({
    best: null,
    alternatives: [],
  });
  const [autoAppliedInfo, setAutoAppliedInfo] = useState<CategorySuggestion | null>(null);
  const [autoAppliedPrev, setAutoAppliedPrev] = useState<{ category: string; subCategory: string } | null>(null);
  const [geminiCatBusy, setGeminiCatBusy] = useState(false);
  const [geminiCatErr, setGeminiCatErr] = useState<string | null>(null);
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const userLockedCategoryRef = useRef(false);
  const baseCatRef = useRef({ category: categories[0] || 'others', subCategory: '' });

  useEffect(() => {
    if (!isOpen) return;
    setSplitMode(false);
    setSplits([]);
    setShowCalc(false);
    setCalcExpr('');
    setCatDropdownOpen(false);
    setSubDropdownOpen(false);
    setCatPrediction({ best: null, alternatives: [] });
    setAutoAppliedInfo(null);
    setAutoAppliedPrev(null);
    setGeminiCatBusy(false);
    setGeminiCatErr(null);
    setHasGeminiKey(Boolean(loadOrbisAiConfig().geminiApiKey.trim()));
    userLockedCategoryRef.current = Boolean(editing || defaultCategory);
    if (profileId) {
      loadGroceryPantryList(profileId)
        .then(setPantrySuggestions)
        .catch(() => {});
    }
    if (editing) {
      const d = new Date(editing.timestamp);
      setType(editing.type);
      setAmount(String(editing.amount));
      setAccount(editing.account || accounts[0] || '');
      setToAccount(editing.toAccount || accounts[1] || accounts[0] || '');
      setBucketAccount(editing.bucketAccount || '');
      setCategory(editing.category || categories[0] || 'others');
      setSubCategory(editing.subCategory || '');
      setAddingSubCategory(false);
      setCustomSubCategory('');
      setDateStr(toDatePart(d));
      setTimeStr(toTimePart(d));
      setNotes(editing.notes || '');
      const existingItems = Array.isArray(editing.items) ? editing.items : [];
      setLineItems(existingItems);
      setSyncToGrocery(false);
      setSyncRowIds([]);
      setSyncTargets({});
      setItemsPasteOpen(false);
      setItemsPickerOpen(false);
      setItemsFeedback(null);
      setAddingCategory(false);
      setCustomCategory('');
      setCatSearch('');
    } else {
      const now = new Date();
      const initCat =
        defaultCategory && categories.includes(defaultCategory)
          ? defaultCategory
          : defaultType === 'income'
          ? 'Salary'
          : categories[0] || 'others';
      setType(defaultType);
      setAmount('');
      setAccount('');
      setToAccount('');
      setBucketAccount('');
      setCategory(initCat);
      setSubCategory('');
      baseCatRef.current = { category: initCat, subCategory: '' };
      setAddingSubCategory(false);
      setCustomSubCategory('');
      setDateStr(toDatePart(now));
      setTimeStr(toTimePart(now));
      setNotes('');
      setLineItems([]);
      setSyncToGrocery(false);
      setSyncRowIds([]);
      setSyncTargets({});
      setItemsPasteOpen(false);
      setItemsPickerOpen(false);
      setItemsFeedback(null);
      setAddingCategory(false);
      setCustomCategory('');
      setCatSearch('');
    }
  }, [isOpen, profileId, editing, defaultType, defaultCategory, defaultAccount, accounts, categories]);

  const filteredCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.toLowerCase().includes(q));
  }, [categories, catSearch]);

  const accountBalanceMap = useMemo(
    () => new Map(computedAccounts.map((a) => [a.name, a.balance])),
    [computedAccounts]
  );

  const accountMetaMap = useMemo(
    () => new Map(computedAccounts.map((a) => [a.name, a])),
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
      isCrossCardBucket?: boolean;
    } | null = null;

    const creditCardNames = buildCreditCardNameSet(computedAccounts);
    const fromIsCard = isCreditCardName(account, creditCardNames);
    let autoResolvedBucketAcc: string | null = null;
    let cardFundingCandidates: Array<{ account: string; label: string }> = [];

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

      const virtualBase = {
        account,
        type: 'expense',
        category: chosenCat,
        subCategory: chosenSub || undefined,
      };
      if (fromIsCard && paydayPlan?.envelopes?.length) {
        const autoEnv = resolveEnvelopeForTransaction(virtualBase, paydayPlan.envelopes, {
          creditCardNames,
          allEnvelopes: paydayPlan.envelopes,
          hubAccount: paydayPlan.hubAccount,
        });
        autoResolvedBucketAcc = autoEnv?.account || null;
        // Collect unique candidate accounts that hold matching buckets (for user override)
        const seen = new Set<string>();
        for (const acc of computedAccounts) {
          if (acc.group === 'credit_card') continue;
          const m = resolveEnvelopeForTransaction(
            { ...virtualBase, bucketAccount: acc.name },
            paydayPlan.envelopes,
            { creditCardNames, allEnvelopes: paydayPlan.envelopes, hubAccount: paydayPlan.hubAccount }
          );
          if (m && !seen.has(m.account)) {
            seen.add(m.account);
            cardFundingCandidates.push({ account: m.account, label: m.label });
          }
        }
      }

      const virtualTxn = {
        ...virtualBase,
        bucketAccount: fromIsCard && bucketAccount ? bucketAccount : undefined,
      };
      const matchedEnv = paydayPlan?.envelopes?.length
        ? resolveEnvelopeForTransaction(virtualTxn, paydayPlan.envelopes, {
            creditCardNames,
            allEnvelopes: paydayPlan.envelopes,
            hubAccount: paydayPlan.hubAccount,
          })
        : null;

      if (matchedEnv && paydayPlan) {
        const st = computeEnvelopeMonthStatus(paydayPlan, matchedEnv.id, txnMonth, baselineTxns, computedAccounts);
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
          isCrossCardBucket: fromIsCard && matchedEnv.account !== account,
        };
      } else if (bucketAccount !== '__none__') {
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
      autoResolvedBucketAcc,
      cardFundingCandidates,
    };
  }, [
    evaluatedAmount,
    splits,
    splitMode,
    type,
    editing,
    account,
    toAccount,
    bucketAccount,
    category,
    subCategory,
    addingCategory,
    customCategory,
    addingSubCategory,
    customSubCategory,
    dateStr,
    accountBalanceMap,
    computedAccounts,
    allTransactions,
    paydayPlan,
    budgets,
  ]);


  const itemNamesKey = useMemo(
    () =>
      lineItems
        .map((r) => r.name.trim())
        .filter((n) => n.length >= 2)
        .join('|'),
    [lineItems]
  );

  // Instant history-first auto-categorization (debounced, zero API spend while typing)
  useEffect(() => {
    if (!isOpen || splitMode || type === 'transfer') {
      setCatPrediction({ best: null, alternatives: [] });
      return;
    }
    const itemNames = itemNamesKey ? itemNamesKey.split('|') : [];
    const hasInput = notes.trim().length >= 3 || itemNames.length > 0;
    if (!hasInput) {
      setCatPrediction({ best: null, alternatives: [] });
      return;
    }
    const timer = window.setTimeout(() => {
      const pred = predictTransactionCategory({
        text: notes,
        itemNames,
        type,
        transactions: allTransactions,
        categories,
        subCategoriesMap,
      });
      setCatPrediction(pred);
      setGeminiCatErr(null);
      if (
        !editing &&
        !userLockedCategoryRef.current &&
        !addingCategory &&
        !addingSubCategory &&
        pred.best &&
        pred.best.confidence >= 0.7
      ) {
        setAutoAppliedPrev((prev) => prev ?? { ...baseCatRef.current });
        setCategory(pred.best.category);
        setSubCategory(pred.best.subCategory || '');
        setAutoAppliedInfo(pred.best);
      }
    }, 240);
    return () => window.clearTimeout(timer);
  }, [isOpen, splitMode, type, notes, itemNamesKey, allTransactions, categories, subCategoriesMap, editing, addingCategory, addingSubCategory]);

  const markCategoryManuallyPicked = () => {
    userLockedCategoryRef.current = true;
    setAutoAppliedInfo(null);
    setAutoAppliedPrev(null);
  };

  const applyCategorySuggestion = (sug: CategorySuggestion) => {
    setAutoAppliedPrev((prev) => prev ?? { category, subCategory });
    setAddingCategory(false);
    setAddingSubCategory(false);
    setCategory(sug.category);
    setSubCategory(sug.subCategory || '');
    setAutoAppliedInfo(sug);
    setGeminiCatErr(null);
    userLockedCategoryRef.current = true;
  };

  const undoAutoCategory = () => {
    const restore = autoAppliedPrev ?? baseCatRef.current;
    setCategory(restore.category);
    setSubCategory(restore.subCategory);
    setAutoAppliedInfo(null);
    setAutoAppliedPrev(null);
    userLockedCategoryRef.current = true;
  };

  const askGeminiCategory = async () => {
    const itemNames = itemNamesKey ? itemNamesKey.split('|') : [];
    if (!notes.trim() && itemNames.length === 0) return;
    setGeminiCatBusy(true);
    setGeminiCatErr(null);
    try {
      const sug = await suggestCategoryWithGemini({
        text: notes,
        itemNames,
        type,
        transactions: allTransactions,
        categories,
        subCategoriesMap,
      });
      if (!sug) {
        setGeminiCatErr('No clear category match found.');
      } else {
        setCatPrediction((prev) => ({
          best: sug,
          alternatives: [prev.best, ...prev.alternatives]
            .filter(
              (x): x is CategorySuggestion =>
                Boolean(x) &&
                !(x!.category === sug.category && (x!.subCategory || '') === (sug.subCategory || ''))
            )
            .slice(0, 2),
        }));
        if (!editing) {
          applyCategorySuggestion(sug);
        }
      }
    } catch (err) {
      setGeminiCatErr(err instanceof Error ? err.message : 'AI lookup failed.');
    } finally {
      setGeminiCatBusy(false);
    }
  };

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

    const isCardExpense =
      type === 'expense' && isCreditCardName(account, buildCreditCardNameSet(computedAccounts));
    const validItems =
      type === 'expense' ? lineItems.filter((it) => it.name.trim().length > 0) : [];
    const summaryLine = validItems.length > 0 ? formatItemsSummaryLine(validItems) : '';
    const finalNotes = notes.trim() || summaryLine;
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
      bucketAccount: isCardExpense && bucketAccount ? bucketAccount : undefined,
      notes: finalNotes,
      items: validItems.length > 0 ? validItems : undefined,
      updatedAt: nowIso,
    };

    onSave(
      [txn],
      addingCategory && customCategory.trim() ? customCategory.trim() : undefined,
      addingSubCategory && customSubCategory.trim()
        ? { parent: chosenCat, name: customSubCategory.trim() }
        : undefined,
      validItems.length > 0 && syncToGrocery && syncRowIds.length > 0
        ? { syncGroceryIds: syncRowIds, syncTargets }
        : undefined
    );
    onClose();
  };
  return {
    account,
    accountBalanceMap,
    accountMetaMap,
    accounts,
    addingCategory,
    addingSubCategory,
    allTransactions,
    amount,
    amountIsExpr,
    applyCategorySuggestion,
    askGeminiCategory,
    autoAppliedInfo,
    bucketAccount,
    budgets,
    calcExpr,
    catDropdownOpen,
    catPrediction,
    catSearch,
    categories,
    category,
    computedAccounts,
    customCategory,
    customCategoryIcons,
    customSubCategory,
    dateStr,
    editing,
    enableSplitMode,
    evaluatedAmount,
    filteredCategories,
    geminiCatBusy,
    geminiCatErr,
    handleSetNow,
    handleSubmit,
    hasGeminiKey,
    isOpen,
    itemsFeedback,
    itemsPasteOpen,
    itemsPickerOpen,
    lineItems,
    livePreview,
    markCategoryManuallyPicked,
    notes,
    onClose,
    onDelete,
    pantrySuggestions,
    paydayPlan,
    profileId,
    setAccount,
    setAddingCategory,
    setAddingSubCategory,
    setAmount,
    setBucketAccount,
    setCalcExpr,
    setCatDropdownOpen,
    setCatSearch,
    setCategory,
    setCustomCategory,
    setCustomSubCategory,
    setDateStr,
    setItemsFeedback,
    setItemsPasteOpen,
    setItemsPickerOpen,
    setLineItems,
    setNotes,
    setShowCalc,
    setSplitMode,
    setSplits,
    setSubCategory,
    setSubDropdownOpen,
    setSyncRowIds,
    setSyncTargets,
    setSyncToGrocery,
    setTimeStr,
    setToAccount,
    setType,
    showCalc,
    splitMode,
    splitTotal,
    splits,
    subCategoriesMap,
    subCategory,
    subDropdownOpen,
    syncRowIds,
    syncTargets,
    syncToGrocery,
    timeStr,
    toAccount,
    type,
    undoAutoCategory,
  };
}

export type TransactionModalController = ReturnType<typeof useTransactionModal>;
