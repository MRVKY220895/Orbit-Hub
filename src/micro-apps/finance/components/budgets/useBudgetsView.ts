import React, { useEffect, useMemo, useState } from 'react';
import { createDefaultGoals, formatMonthLabel, getEnvelopeMonthAmount, getMonthKey } from '../../store';
import type { ComputedAccount } from '../../store';
import type { AccountMeta, BillFrequency, BillShareMode, CustomIconConfig, PaydayPlan, RecurringBillConfig, SavingsGoal, SplitGroup, Transaction } from '../../types';
import { FREQUENCY_META, inferDefaultFrequency, isBillDueInMonth } from './budgetsMeta';

export interface BudgetsViewProps {
  transactions: Transaction[];
  accounts: ComputedAccount[];
  categories: string[];
  subCategoriesMap?: Record<string, string[]>;
  goals?: SavingsGoal[];
  recurringBillConfigs?: RecurringBillConfig[];
  splitGroups?: SplitGroup[];
  paydayPlan?: PaydayPlan;
  selectedMonth: string;
  customCategoryIcons?: Record<string, CustomIconConfig>;
  customAccountIcons?: Record<string, CustomIconConfig>;
  openPaydaySignal?: number;
  onSaveGoals: (goals: SavingsGoal[]) => void;
  onSaveRecurringBills: (configs: RecurringBillConfig[]) => void;
  onQuickPayRecurring: (account: string, category: string, amount: number, notes: string, subCategory?: string, monthKey?: string) => void;
  onPayRecurringBill?: (bill: RecurringBillConfig, activeMonth: string) => void;
  onPostBillCycleToSplits?: (bill: RecurringBillConfig, activeMonth: string) => void;
  onSavePaydayPlan?: (next: PaydayPlan) => void;
  onExecutePaydayTransfer?: (fromAccount: string, toAccount: string, amount: number, notes: string, monthKey?: string) => void;
  onLogSalaryIncome?: (account: string, amount: number, contributorName: string, monthKey?: string) => void;
  onUpdateAccountMeta?: (name: string, patch: Partial<AccountMeta>) => void;
  onOpenCategoryLedger?: (account: string, category: string) => void;
}

export function useBudgetsView({ transactions, accounts, categories, subCategoriesMap = {}, goals: incomingGoals, recurringBillConfigs = [], splitGroups = [], paydayPlan, selectedMonth, customCategoryIcons, customAccountIcons, openPaydaySignal = 0, onSaveGoals, onSaveRecurringBills, onQuickPayRecurring, onPayRecurringBill, onPostBillCycleToSplits, onSavePaydayPlan, onExecutePaydayTransfer, onLogSalaryIncome, onUpdateAccountMeta, onOpenCategoryLedger }: BudgetsViewProps) {
  const [sectionTab, setSectionTab] = useState<'bills' | 'payday'>('bills');

  useEffect(() => {
    if (openPaydaySignal > 0) setSectionTab('payday');
  }, [openPaydaySignal]);
  const goals = incomingGoals && incomingGoals.length > 0 ? incomingGoals : createDefaultGoals();
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalKind, setGoalKind] = useState<'savings' | 'debt'>('savings');
  const [goalTarget, setGoalTarget] = useState('100000');
  const [goalMonthly, setGoalMonthly] = useState('10000');
  const [goalAccount, setGoalAccount] = useState(accounts[0]?.name || '');

  // Add / Edit Recurring Bill form state
  const [showBillForm, setShowBillForm] = useState(false);
  const [editingBillId, setEditingBillId] = useState<string | null>(null);
  const [billName, setBillName] = useState('');
  const [billCategory, setBillCategory] = useState(categories[0] || 'Bills');
  const [billSubCategory, setBillSubCategory] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billAccount, setBillAccount] = useState(accounts[0]?.name || '');
  const [billFreq, setBillFreq] = useState<BillFrequency>('monthly');
  const [billAnchorMonth, setBillAnchorMonth] = useState('1');
  const [billIsCustom, setBillIsCustom] = useState(true);
  const [billShareMode, setBillShareMode] = useState<BillShareMode>('regular');
  const [billSharedWith, setBillSharedWith] = useState('');
  const [billSplitGroupId, setBillSplitGroupId] = useState('');
  const [billSplitPct, setBillSplitPct] = useState('50');
  const [billMyShare, setBillMyShare] = useState('');
  const [billInstallment, setBillInstallment] = useState('');
  const [billCyclePaid, setBillCyclePaid] = useState('0');
  const [billCyclePosted, setBillCyclePosted] = useState(false);

  const activeMonth =
    selectedMonth === 'ALL'
      ? getMonthKey(transactions[0]?.timestamp || new Date().toISOString())
      : selectedMonth;

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.name, a])), [accounts]);

  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of transactions) {
      if (t.type !== 'expense') continue;
      if (getMonthKey(t.timestamp) !== activeMonth) continue;
      map.set(t.category, (map.get(t.category) || 0) + t.amount);
    }
    return map;
  }, [transactions, activeMonth]);

  const cumulativeByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of transactions) {
      if (t.type !== 'expense') continue;
      map.set(t.category, (map.get(t.category) || 0) + t.amount);
    }
    return map;
  }, [transactions]);

  // Recurring bills / EMIs: merge auto-detected bills + user frequency overrides + custom bills
  const recurringBills = useMemo(() => {
    const configById = new Map(recurringBillConfigs.map((c) => [c.id, c]));
    const catMonths = new Map<string, Set<string>>();
    const catLast = new Map<string, { amount: number; account: string; lastMonthNum: number }>();

    for (const t of transactions) {
      if (t.type !== 'expense') continue;
      const mk = getMonthKey(t.timestamp);
      if (!catMonths.has(t.category)) catMonths.set(t.category, new Set());
      catMonths.get(t.category)!.add(mk);
      if (!catLast.has(t.category)) {
        const moNum = parseInt(mk.split('-')[1], 10) || 1;
        catLast.set(t.category, { amount: t.amount, account: t.account, lastMonthNum: moNum });
      }
    }

    const fixedKeywords = [
      'rent', 'loan', 'emi', 'insurance', 'ott', 'drive', 'bill', 'amma',
      'gold', 'spotify', 'wifi', 'sewage', 'current', 'electric', 'water', 'eb',
    ];

    const merged = new Map<
      string,
      {
        id: string;
        name: string;
        category: string;
        subCategory?: string;
        amount: number;
        payableNow: number;
        account: string;
        frequency: BillFrequency;
        anchorMonth: number;
        monthsActive: number;
        paidThisMonth: boolean;
        dueThisMonth: boolean;
        nextDueLabel: string;
        monthlyEquivalent: number;
        isCustom: boolean;
        shareMode: BillShareMode;
        sharedWith?: string;
        splitGroupId?: string;
        myShareAmount?: number;
        installmentAmount?: number;
        cyclePaidSoFar: number;
        cyclePostedToSplits?: boolean;
        fromPaydayBucket?: boolean;
      }
    >();

    const isBillPaidThisMonth = (
      cat: string,
      sub?: string,
      billTitle?: string,
      paidMonths?: Record<string, string>
    ) => {
      if (paidMonths?.[activeMonth]) return true;
      const cLow = cat.trim().toLowerCase();
      const sLow = (sub || '').trim().toLowerCase();
      const nLow = (billTitle || '').trim().toLowerCase();
      for (const t of transactions) {
        if (t.deletedAt || t.type !== 'expense') continue;
        if (getMonthKey(t.timestamp) !== activeMonth) continue;
        const tCat = t.category.trim().toLowerCase();
        const tSub = (t.subCategory || '').trim().toLowerCase();
        const tNotes = (t.notes || '').trim().toLowerCase();
        if (sLow) {
          if (tCat === cLow && tSub === sLow) return true;
          if (!tSub && tCat === sLow) return true;
          if (!tSub && tCat === cLow && tNotes && (tNotes.includes(sLow) || (nLow.length >= 3 && tNotes.includes(nLow)))) {
            return true;
          }
        } else {
          // Strict match when Sub-Category is blank: never mark unrelated bills in the same parent category as Paid!
          if (nLow && nLow === cLow && tCat === cLow) return true;
          if (nLow && (tCat === nLow || tSub === nLow)) return true;
          if (tCat === cLow && nLow.length >= 3 && tNotes.includes(nLow)) return true;
        }
      }
      return false;
    };

    // 1. Auto-detected from transactions
    for (const [category, months] of catMonths.entries()) {
      const lower = category.toLowerCase();
      const cfg = configById.get(category);
      const isMatch = cfg || (months.size >= 2 && fixedKeywords.some((k) => lower.includes(k)));
      if (!isMatch) continue;
      const last = catLast.get(category) || { amount: 0, account: accounts[0]?.name || '', lastMonthNum: 1 };
      const frequency = cfg?.frequency || inferDefaultFrequency(category);
      const anchorMonth = cfg?.anchorMonth || last.lastMonthNum || 1;
      const amount = cfg ? cfg.amount : last.amount;
      const account = cfg?.account || last.account;
      const dueInfo = isBillDueInMonth(activeMonth, frequency, anchorMonth);
      const interval = FREQUENCY_META[frequency].intervalMonths;
      const shareMode: BillShareMode = cfg?.shareMode || 'regular';
      const myShare = cfg?.myShareAmount ?? (shareMode === 'regular' ? amount : Math.round((amount / 2) * 100) / 100);
      const installment =
        shareMode === 'family-pays-installment'
          ? cfg?.installmentAmount ?? Math.round((myShare / interval) * 100) / 100
          : amount;
      const dueThisMonth = shareMode === 'family-pays-installment' ? true : dueInfo.due;
      const payableNow = shareMode === 'family-pays-installment' ? installment : amount;
      const monthlyEq =
        shareMode === 'family-pays-installment'
          ? installment
          : shareMode === 'i-pay-split'
          ? Math.round((myShare / interval) * 100) / 100
          : Math.round((amount / interval) * 100) / 100;

      merged.set(category, {
        id: category,
        name: cfg?.name || category,
        category,
        subCategory: cfg?.subCategory,
        amount,
        payableNow,
        account,
        frequency,
        anchorMonth,
        monthsActive: months.size,
        paidThisMonth: isBillPaidThisMonth(category, cfg?.subCategory, cfg?.name || category, cfg?.paidMonths),
        dueThisMonth,
        nextDueLabel: dueInfo.nextDueLabel,
        monthlyEquivalent: monthlyEq,
        isCustom: false,
        shareMode,
        sharedWith: cfg?.sharedWith,
        splitGroupId: cfg?.splitGroupId,
        myShareAmount: cfg?.myShareAmount,
        installmentAmount: cfg?.installmentAmount,
        cyclePaidSoFar: cfg?.cyclePaidSoFar || 0,
        cyclePostedToSplits: cfg?.cyclePostedToSplits,
      });
    }

    // 2. User-added custom bills (not yet in transaction history)
    for (const cfg of recurringBillConfigs) {
      if (merged.has(cfg.id)) continue;
      const dueInfo = isBillDueInMonth(activeMonth, cfg.frequency, cfg.anchorMonth || 1);
      const interval = FREQUENCY_META[cfg.frequency].intervalMonths;
      const shareMode: BillShareMode = cfg.shareMode || 'regular';
      const myShare = cfg.myShareAmount ?? (shareMode === 'regular' ? cfg.amount : Math.round((cfg.amount / 2) * 100) / 100);
      const installment =
        shareMode === 'family-pays-installment'
          ? cfg.installmentAmount ?? Math.round((myShare / interval) * 100) / 100
          : cfg.amount;
      const dueThisMonth = shareMode === 'family-pays-installment' ? true : dueInfo.due;
      const payableNow = shareMode === 'family-pays-installment' ? installment : cfg.amount;
      const monthlyEq =
        shareMode === 'family-pays-installment'
          ? installment
          : shareMode === 'i-pay-split'
          ? Math.round((myShare / interval) * 100) / 100
          : Math.round((cfg.amount / interval) * 100) / 100;

      merged.set(cfg.id, {
        id: cfg.id,
        name: cfg.name,
        category: cfg.category,
        subCategory: cfg.subCategory,
        amount: cfg.amount,
        payableNow,
        account: cfg.account || accounts[0]?.name || '',
        frequency: cfg.frequency,
        anchorMonth: cfg.anchorMonth || 1,
        monthsActive: catMonths.get(cfg.category)?.size || 0,
        paidThisMonth: isBillPaidThisMonth(cfg.category, cfg.subCategory, cfg.name, cfg.paidMonths),
        dueThisMonth,
        nextDueLabel: dueInfo.nextDueLabel,
        monthlyEquivalent: monthlyEq,
        isCustom: true,
        shareMode,
        sharedWith: cfg.sharedWith,
        splitGroupId: cfg.splitGroupId,
        myShareAmount: cfg.myShareAmount,
        installmentAmount: cfg.installmentAmount,
        cyclePaidSoFar: cfg.cyclePaidSoFar || 0,
        cyclePostedToSplits: cfg.cyclePostedToSplits,
      });
    }

    // 3. Auto-surface Payday Account Buckets whose category is Bills/Loan or mode is direct payout
    const paydayDoneSet = new Set(paydayPlan?.completedTransfers?.[activeMonth] || []);
    if (paydayPlan?.envelopes?.length) {
      const existingValues = Array.from(merged.values());
      for (const env of paydayPlan.envelopes) {
        const catLow = env.category.trim().toLowerCase();
        const isBillBucket = catLow === 'bills' || catLow === 'loan' || env.mode === 'direct';
        if (!isBillBucket) continue;

        const envBillId = `envbill_${env.id}`;
        if (merged.has(envBillId)) continue;

        const lblLow = env.label.trim().toLowerCase();
        const subLow = (env.subCategory || '').trim().toLowerCase();
        const alreadyPresent = existingValues.some((b) => {
          if (b.name.trim().toLowerCase() === lblLow) return true;
          if (subLow && b.category.trim().toLowerCase() === catLow && (b.subCategory || '').trim().toLowerCase() === subLow) {
            return true;
          }
          return false;
        });
        if (alreadyPresent) continue;

        const amt = getEnvelopeMonthAmount(paydayPlan, env.id, activeMonth);
        if (amt <= 0) continue;

        const freq = inferDefaultFrequency(env.label);
        const interval = FREQUENCY_META[freq].intervalMonths;
        const anchor = parseInt(activeMonth.split('-')[1], 10) || 1;
        const paidInPayday = paydayDoneSet.has(`direct::${env.id}`);
        const paidInLedger = isBillPaidThisMonth(env.category, env.subCategory, env.label);

        merged.set(envBillId, {
          id: envBillId,
          name: env.label,
          category: env.category,
          subCategory: env.subCategory,
          amount: amt,
          payableNow: amt,
          account: env.account || accounts[0]?.name || '',
          frequency: freq,
          anchorMonth: anchor,
          monthsActive: catMonths.get(env.category)?.size || 0,
          paidThisMonth: paidInPayday || paidInLedger,
          dueThisMonth: true,
          nextDueLabel: formatMonthLabel(activeMonth),
          monthlyEquivalent: Math.round((amt / interval) * 100) / 100,
          isCustom: false,
          shareMode: 'regular',
          cyclePaidSoFar: 0,
          fromPaydayBucket: true,
        });
      }
    }

    return Array.from(merged.values()).sort(
      (a, b) => Number(b.dueThisMonth) - Number(a.dueThisMonth) || b.amount - a.amount
    );
  }, [transactions, spentByCategory, accounts, recurringBillConfigs, activeMonth, paydayPlan]);

  const upsertBillConfig = (cfg: RecurringBillConfig) => {
    const exists = recurringBillConfigs.some((c) => c.id === cfg.id);
    const next = exists
      ? recurringBillConfigs.map((c) => (c.id === cfg.id ? cfg : c))
      : [...recurringBillConfigs, cfg];
    onSaveRecurringBills(next);
  };

  const handleSaveBillForm = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(billAmount) || 0;
    if (!billName.trim()) return;
    const id = editingBillId || `bill_${Date.now().toString(36)}`;
    const interval = FREQUENCY_META[billFreq].intervalMonths;
    const parsedMyShare =
      billShareMode === 'regular'
        ? undefined
        : billMyShare.trim() !== ''
        ? Math.max(0, parseFloat(billMyShare) || 0)
        : Math.round((amt / 2) * 100) / 100;
    const parsedInstallment =
      billShareMode === 'family-pays-installment'
        ? billInstallment.trim() !== ''
          ? Math.max(0, parseFloat(billInstallment) || 0)
          : Math.round(((parsedMyShare || amt) / interval) * 100) / 100
        : undefined;

    upsertBillConfig({
      id,
      name: billName.trim(),
      category: billCategory,
      subCategory: billSubCategory.trim() || undefined,
      amount: amt,
      account: billAccount || accounts[0]?.name || '',
      frequency: billFreq,
      anchorMonth: Math.min(12, Math.max(1, parseInt(billAnchorMonth, 10) || 1)),
      isCustom: editingBillId ? billIsCustom : true,
      shareMode: billShareMode,
      sharedWith: billShareMode !== 'regular' ? billSharedWith.trim() || 'Family' : undefined,
      splitGroupId: billShareMode !== 'regular' && billSplitGroupId ? billSplitGroupId : undefined,
      myShareAmount: parsedMyShare,
      installmentAmount: parsedInstallment,
      cyclePaidSoFar:
        billShareMode === 'family-pays-installment'
          ? Math.max(0, parseFloat(billCyclePaid) || 0)
          : undefined,
      cyclePostedToSplits: billShareMode === 'family-pays-installment' ? billCyclePosted : undefined,
      updatedAt: new Date().toISOString(),
    });
    setShowBillForm(false);
    setEditingBillId(null);
    setBillName('');
    setBillSubCategory('');
    setBillAmount('');
    setBillShareMode('regular');
    setBillSharedWith('');
    setBillSplitGroupId('');
    setBillSplitPct('50');
    setBillMyShare('');
    setBillInstallment('');
    setBillCyclePaid('0');
    setBillCyclePosted(false);
  };

  const dueThisMonthTotal = recurringBills
    .filter((b) => b.dueThisMonth)
    .reduce((s, b) => s + b.payableNow, 0);
  const monthlyAvgBillsTotal = recurringBills.reduce((s, b) => s + b.monthlyEquivalent, 0);

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(goalTarget);
    const monthly = parseFloat(goalMonthly) || 0;
    if (!goalName.trim() || Number.isNaN(target) || target <= 0) return;
    const next: SavingsGoal = {
      id: `goal_${Date.now().toString(36)}`,
      name: goalName.trim(),
      kind: goalKind,
      targetAmount: target,
      linkedAccount: goalAccount || undefined,
      monthlyContribution: monthly,
      updatedAt: new Date().toISOString(),
    };
    onSaveGoals([...goals, next]);
    setGoalName('');
    setShowAddGoal(false);
  };

  const pendingPaydayCount = useMemo(() => {
    if (!paydayPlan) return 0;
    const doneSet = new Set(paydayPlan.completedTransfers[activeMonth] || []);
    const destSet = new Set(
      paydayPlan.envelopes
        .filter((e) => e.mode === 'transfer' && e.account !== paydayPlan.hubAccount)
        .map((e) => e.account)
    );
    let count = 0;
    for (const d of destSet) {
      if (!doneSet.has(`transfer::${d}`)) count++;
    }
    if (paydayPlan.runbookIncludePayouts !== false) {
      for (const e of paydayPlan.envelopes) {
        if (e.mode === 'direct' && !doneSet.has(`direct::${e.id}`)) count++;
      }
    }
    return count;
  }, [paydayPlan, activeMonth]);
  return {
    accountMap,
    accounts,
    activeMonth,
    billAccount,
    billAmount,
    billAnchorMonth,
    billCategory,
    billCyclePaid,
    billFreq,
    billInstallment,
    billMyShare,
    billName,
    billShareMode,
    billSharedWith,
    billSplitGroupId,
    billSplitPct,
    billSubCategory,
    categories,
    cumulativeByCategory,
    customAccountIcons,
    customCategoryIcons,
    dueThisMonthTotal,
    editingBillId,
    goalAccount,
    goalKind,
    goalMonthly,
    goalName,
    goalTarget,
    goals,
    handleAddGoal,
    handleSaveBillForm,
    monthlyAvgBillsTotal,
    onExecutePaydayTransfer,
    onLogSalaryIncome,
    onOpenCategoryLedger,
    onPayRecurringBill,
    onPostBillCycleToSplits,
    onQuickPayRecurring,
    onSaveGoals,
    onSavePaydayPlan,
    onSaveRecurringBills,
    onUpdateAccountMeta,
    paydayPlan,
    pendingPaydayCount,
    recurringBillConfigs,
    recurringBills,
    sectionTab,
    setBillAccount,
    setBillAmount,
    setBillAnchorMonth,
    setBillCategory,
    setBillCyclePaid,
    setBillCyclePosted,
    setBillFreq,
    setBillInstallment,
    setBillIsCustom,
    setBillMyShare,
    setBillName,
    setBillShareMode,
    setBillSharedWith,
    setBillSplitGroupId,
    setBillSplitPct,
    setBillSubCategory,
    setEditingBillId,
    setGoalAccount,
    setGoalKind,
    setGoalMonthly,
    setGoalName,
    setGoalTarget,
    setSectionTab,
    setShowAddGoal,
    setShowBillForm,
    showAddGoal,
    showBillForm,
    splitGroups,
    subCategoriesMap,
    transactions,
    upsertBillConfig,
  };
}

export type BudgetsViewController = ReturnType<typeof useBudgetsView>;
