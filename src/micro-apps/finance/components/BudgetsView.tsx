import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Repeat,
  Trophy,
  X,
  TrendingUp,
  Edit3,
  CalendarClock,
  Users,
  RotateCcw,
  Send,
} from 'lucide-react';
import {
  computeEnvelopeMonthStatus,
  createDefaultGoals,
  doesTransactionMatchEnvelope,
  formatINR,
  formatMonthLabel,
  getEnvelopeMonthAmount,
  getMonthKey,
  type ComputedAccount,
} from '../store';
import { getCategoryIcon } from '../icons';
import { PaydayPlanView } from './PaydayPlanView';
import type {
  BillFrequency,
  BillShareMode,
  CustomIconConfig,
  PaydayPlan,
  RecurringBillConfig,
  SavingsGoal,
  SplitGroup,
  Transaction,
} from '../types';

const FREQUENCY_META: Record<
  BillFrequency,
  { label: string; short: string; intervalMonths: number }
> = {
  monthly: { label: 'Every Month', short: 'Monthly', intervalMonths: 1 },
  bimonthly: { label: 'Bi-Monthly (Every 2 mos)', short: 'Bi-Monthly', intervalMonths: 2 },
  quarterly: { label: 'Quarterly (Every 3 mos)', short: 'Quarterly', intervalMonths: 3 },
  'half-yearly': { label: 'Half-Yearly (Every 6 mos)', short: 'Half-Yearly', intervalMonths: 6 },
  yearly: { label: 'Yearly (Every 12 mos)', short: 'Yearly', intervalMonths: 12 },
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function inferDefaultFrequency(category: string): BillFrequency {
  const lower = category.toLowerCase();
  if (lower.includes('current') || lower.includes('electric') || lower.includes('eb') || lower.includes('sewage') || lower.includes('water')) {
    return 'bimonthly';
  }
  if (lower.includes('insurance')) return 'yearly';
  return 'monthly';
}

function isBillDueInMonth(
  activeMonth: string,
  frequency: BillFrequency,
  anchorMonth: number
): { due: boolean; nextDueLabel: string } {
  const [yrStr, moStr] = activeMonth.split('-');
  const yr = parseInt(yrStr, 10) || new Date().getFullYear();
  const mo = parseInt(moStr, 10) || new Date().getMonth() + 1; // 1..12
  const interval = FREQUENCY_META[frequency].intervalMonths;
  if (interval === 1) return { due: true, nextDueLabel: `${MONTH_NAMES[mo - 1]} ${yr}` };

  const diff = ((mo - anchorMonth) % interval + interval) % interval;
  if (diff === 0) {
    return { due: true, nextDueLabel: `${MONTH_NAMES[mo - 1]} ${yr}` };
  }
  const monthsAhead = interval - diff;
  const nextDate = new Date(yr, mo - 1 + monthsAhead, 1);
  return {
    due: false,
    nextDueLabel: `${MONTH_NAMES[nextDate.getMonth()]} ${nextDate.getFullYear()}`,
  };
}

interface BudgetsViewProps {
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
  onQuickPayRecurring: (account: string, category: string, amount: number, notes: string, subCategory?: string) => void;
  onPayRecurringBill?: (bill: RecurringBillConfig, activeMonth: string) => void;
  onPostBillCycleToSplits?: (bill: RecurringBillConfig, activeMonth: string) => void;
  onSavePaydayPlan?: (next: PaydayPlan) => void;
  onExecutePaydayTransfer?: (fromAccount: string, toAccount: string, amount: number, notes: string) => void;
  onLogSalaryIncome?: (account: string, amount: number, contributorName: string) => void;
  onOpenCategoryLedger?: (account: string, category: string) => void;
}

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  transactions,
  accounts,
  categories,
  subCategoriesMap = {},
  goals: incomingGoals,
  recurringBillConfigs = [],
  splitGroups = [],
  paydayPlan,
  selectedMonth,
  customCategoryIcons,
  customAccountIcons,
  openPaydaySignal = 0,
  onSaveGoals,
  onSaveRecurringBills,
  onQuickPayRecurring,
  onPayRecurringBill,
  onPostBillCycleToSplits,
  onSavePaydayPlan,
  onExecutePaydayTransfer,
  onLogSalaryIncome,
  onOpenCategoryLedger,
}) => {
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

  return (
    <div className="space-y-6">
      {/* Consolidated Sub-Tab Bar: Bills & Goals | Account Buckets & Payday Split */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#12151E] border border-white/8">
          <button
            type="button"
            onClick={() => setSectionTab('bills')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              sectionTab === 'bills'
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" /> Bills &amp; Goals
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('payday')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              sectionTab === 'payday'
                ? 'bg-indigo-500/20 text-indigo-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Send className="w-3.5 h-3.5" /> Account Buckets &amp; Payday Split
            {pendingPaydayCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-mono-num">
                {pendingPaydayCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {sectionTab === 'payday' && onSavePaydayPlan && onExecutePaydayTransfer && onLogSalaryIncome ? (
        <PaydayPlanView
          plan={paydayPlan}
          transactions={transactions}
          accounts={accounts}
          categories={categories}
          subCategoriesMap={subCategoriesMap}
          selectedMonth={activeMonth}
          customCategoryIcons={customCategoryIcons}
          customAccountIcons={customAccountIcons}
          onSavePlan={onSavePaydayPlan}
          onExecuteTransfer={onExecutePaydayTransfer}
          onExecuteDirectPayout={onQuickPayRecurring}
          onLogSalaryIncome={onLogSalaryIncome}
          onOpenCategoryLedger={onOpenCategoryLedger || (() => {})}
        />
      ) : (
      <>
      {/* Section 1: Savings & Debt Payoff Goals */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              Savings Goals, Debt Payoff & Recurring Bills
            </h2>
            <p className="text-xs text-slate-400">
              Live progress toward milestones & recurring bills for{' '}
              <span className="text-emerald-400 font-medium">{formatMonthLabel(activeMonth)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddGoal((v) => !v)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Add Goal
          </button>
        </div>

        {showAddGoal && (
          <form
            onSubmit={handleAddGoal}
            className="rounded-2xl bg-[#12151E] border border-emerald-500/35 p-4 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
          >
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">Goal Name</label>
              <input
                type="text"
                required
                placeholder="e.g. House Downpayment, Car Fund..."
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Type</label>
              <select
                value={goalKind}
                onChange={(e) => setGoalKind(e.target.value as 'savings' | 'debt')}
                className="w-full px-2.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="savings" className="bg-[#12151E]">Savings Goal</option>
                <option value="debt" className="bg-[#12151E]">Debt / Loan Payoff</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Linked Account</label>
              <select
                value={goalAccount}
                onChange={(e) => setGoalAccount(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="" className="bg-[#12151E]">None (Manual)</option>
                {accounts.map((a) => (
                  <option key={a.name} value={a.name} className="bg-[#12151E]">{a.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Target / Monthly ₹</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  required
                  placeholder="Target"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  className="w-1/2 px-2 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                />
                <input
                  type="number"
                  placeholder="/mo"
                  value={goalMonthly}
                  onChange={(e) => setGoalMonthly(e.target.value)}
                  className="w-1/2 px-2 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                />
              </div>
            </div>
            <div className="flex gap-1.5">
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs h-[34px]"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setShowAddGoal(false)}
                className="px-2.5 py-2 rounded-xl bg-white/5 text-slate-400 hover:text-white h-[34px]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((g) => {
            const current = g.linkedAccount
              ? accountMap.get(g.linkedAccount)?.balance || 0
              : g.linkedCategory
              ? cumulativeByCategory.get(g.linkedCategory) || 0
              : g.manualAmount || 0;

            const pct = g.targetAmount > 0 ? Math.min(100, (current / g.targetAmount) * 100) : 0;
            const remaining = Math.max(0, g.targetAmount - current);
            const monthsLeft =
              remaining > 0 && g.monthlyContribution > 0
                ? Math.ceil(remaining / g.monthlyContribution)
                : 0;

            const projectedDate =
              monthsLeft > 0
                ? new Date(new Date().getFullYear(), new Date().getMonth() + monthsLeft, 1).toLocaleDateString(
                    'en-US',
                    { month: 'short', year: 'numeric' }
                  )
                : 'Achieved!';

            const radius = 20;
            const circ = 2 * Math.PI * radius;
            const offset = circ - (pct / 100) * circ;
            const stroke = g.kind === 'debt' ? '#6366F1' : '#10B981';

            return (
              <div
                key={g.id}
                className="rounded-2xl bg-[#12151E] border border-white/8 p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span
                        className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                          g.kind === 'debt'
                            ? 'bg-indigo-500/15 text-indigo-300'
                            : 'bg-emerald-500/15 text-emerald-400'
                        }`}
                      >
                        {g.kind === 'debt' ? 'Debt Payoff' : 'Savings Goal'}
                      </span>
                      <h3 className="text-sm font-bold text-white truncate mt-1">{g.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSaveGoals(goals.filter((x) => x.id !== g.id))}
                      className="p-1 text-slate-500 hover:text-rose-400 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="text-xs font-mono-num">
                    <strong className="text-white">{formatINR(current)}</strong>{' '}
                    <span className="text-slate-500">of {formatINR(g.targetAmount)}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <TrendingUp className="w-3 h-3 text-emerald-400" />
                      {formatINR(g.monthlyContribution, true)}/mo
                    </span>
                    <span>·</span>
                    <span>
                      ETA: <strong className="text-slate-200">{projectedDate}</strong>
                      {monthsLeft > 0 ? ` (${monthsLeft} mos)` : ''}
                    </span>
                  </div>
                </div>

                {/* Circular Progress Ring */}
                <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                  <svg className="w-14 h-14 -rotate-90" viewBox="0 0 48 48">
                    <circle cx="24" cy="24" r={radius} fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="5" />
                    <circle
                      cx="24"
                      cy="24"
                      r={radius}
                      fill="none"
                      stroke={stroke}
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={circ}
                      strokeDashoffset={offset}
                    />
                  </svg>
                  <span className="absolute text-[11px] font-bold font-mono-num text-white">
                    {Math.round(pct)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 2: Recurring Bills & EMIs with Frequencies (Monthly, Bi-Monthly, Quarterly, Yearly) */}
      <div className="rounded-2xl bg-[#12151E] border border-white/8 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Repeat className="w-4 h-4 text-indigo-400" />
              Recurring Bills & EMIs Checklist
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Due in <strong className="text-emerald-400">{formatMonthLabel(activeMonth)}</strong>:{' '}
              <strong className="font-mono-num text-white">{formatINR(dueThisMonthTotal)}</strong> · Monthly Avg:{' '}
              <strong className="font-mono-num text-indigo-300">{formatINR(monthlyAvgBillsTotal)}/mo</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingBillId(null);
              setBillName('');
              setBillCategory(categories.includes('Bills') ? 'Bills' : categories[0] || 'others');
              setBillSubCategory('');
              setBillAmount('');
              setBillAccount(accounts[0]?.name || '');
              setBillFreq('monthly');
              setBillAnchorMonth(String(parseInt(activeMonth.split('-')[1], 10) || 1));
              setBillIsCustom(true);
              setBillShareMode('regular');
              setBillSharedWith('');
              setBillSplitGroupId('');
              setBillSplitPct('50');
              setBillMyShare('');
              setBillInstallment('');
              setBillCyclePaid('0');
              setBillCyclePosted(false);
              setShowBillForm((v) => !v);
            }}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Add Bill
          </button>
        </div>

        {showBillForm && (
          <form
            onSubmit={handleSaveBillForm}
            className="p-3.5 rounded-xl bg-[#0B0D12] border border-indigo-500/35 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">
                {editingBillId ? 'Edit Recurring Bill & Split Settings' : 'Add Recurring Bill'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowBillForm(false);
                  setEditingBillId(null);
                }}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 3-Mode Bill Type Switcher */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#12151E] border border-white/8">
              {(
                [
                  { id: 'regular', label: 'Regular (My Bill)', sub: 'Paid by me in full' },
                  { id: 'i-pay-split', label: 'I Pay Full → Split', sub: 'e.g. ACT Internet ₹6k split 50/50' },
                  { id: 'family-pays-installment', label: 'Family Pays → I Repay', sub: 'e.g. Insurance ₹40k (₹2k/mo) or OTT ₹300' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setBillShareMode(m.id)}
                  className={`text-left px-2.5 py-2 rounded-lg transition ${
                    billShareMode === m.id
                      ? 'bg-indigo-500/20 border border-indigo-500/40 text-white'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  <div className="text-[11px] font-semibold flex items-center gap-1.5">
                    {m.id !== 'regular' && <Users className="w-3 h-3 text-indigo-400 shrink-0" />}
                    {m.label}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">{m.sub}</div>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end">
              <div className="sm:col-span-2">
                <label className="block text-[10px] text-slate-400 mb-1">Bill Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rent, Current Bill (EB), Sewage, OTT"
                  value={billName}
                  onChange={(e) => setBillName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Frequency</label>
                <select
                  value={billFreq}
                  onChange={(e) => setBillFreq(e.target.value as BillFrequency)}
                  className="w-full px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                >
                  {(Object.keys(FREQUENCY_META) as BillFrequency[]).map((f) => (
                    <option key={f} value={f} className="bg-[#12151E]">
                      {FREQUENCY_META[f].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Cycle Start Month</label>
                <select
                  value={billAnchorMonth}
                  onChange={(e) => setBillAnchorMonth(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                >
                  {MONTH_NAMES.map((m, idx) => (
                    <option key={m} value={idx + 1} className="bg-[#12151E]">
                      {m} {billFreq === 'bimonthly' ? (idx % 2 === 0 ? '(Odd mos)' : '(Even mos)') : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">
                  {billShareMode === 'regular' ? 'Amount ₹' : 'Full Cycle Bill ₹'}
                </label>
                <input
                  type="number"
                  step="10"
                  placeholder={billShareMode === 'family-pays-installment' ? 'e.g. 40000' : 'e.g. 6000'}
                  value={billAmount}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setBillAmount(nextVal);
                    const full = parseFloat(nextVal);
                    const pct = parseFloat(billSplitPct);
                    if (billShareMode !== 'regular' && !Number.isNaN(full) && full > 0 && !Number.isNaN(pct)) {
                      setBillMyShare(String(Math.round((full * pct) / 100)));
                    }
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Pay From Account</label>
                <select
                  value={billAccount}
                  onChange={(e) => setBillAccount(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                >
                  {accounts.map((a) => (
                    <option key={a.name} value={a.name} className="bg-[#12151E]">
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {/* Shared Family Split Settings */}
            {billShareMode !== 'regular' && (() => {
              const fullAmt = parseFloat(billAmount) || 0;
              const myShareNum = billMyShare.trim() !== '' ? parseFloat(billMyShare) || 0 : Math.round((fullAmt / 2) * 100) / 100;
              const otherOwes = Math.max(0, Math.round((fullAmt - myShareNum) * 100) / 100);
              const interval = FREQUENCY_META[billFreq].intervalMonths;
              const suggestedMonthly = Math.round((myShareNum / interval) * 100) / 100;
              return (
                <div className="p-3 rounded-xl bg-indigo-500/[0.06] border border-indigo-500/25 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-indigo-300 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      {billShareMode === 'i-pay-split'
                        ? 'Split Sync: Pay Full in Ledger → Track Owed in Splits'
                        : 'Family-Paid Sync: Track Cycle Progress + Monthly Repayment in Splits & Ledger'}
                    </span>
                    {billShareMode === 'i-pay-split' && fullAmt > 0 && (
                      <span className="font-mono-num text-emerald-400 font-semibold">
                        {billSharedWith.trim() || 'Family'} owes {formatINR(otherOwes)}
                      </span>
                    )}
                  </div>
                  <div className={`grid grid-cols-1 ${billShareMode === 'family-pays-installment' ? 'sm:grid-cols-6' : 'sm:grid-cols-4'} gap-2.5`}>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        {billShareMode === 'i-pay-split' ? 'Split With (Person) *' : 'Paid By (Family Person) *'}
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Family Member"
                        value={billSharedWith}
                        onChange={(e) => setBillSharedWith(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Sync to Split Group</label>
                      <select
                        value={billSplitGroupId}
                        onChange={(e) => setBillSplitGroupId(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                      >
                        <option value="" className="bg-[#12151E]">
                          Auto-create / match "{billSharedWith.trim() || 'Family'}"
                        </option>
                        {splitGroups.map((g) => (
                          <option key={g.id} value={g.id} className="bg-[#12151E]">
                            {g.name} ({g.members.join(', ')})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        My Split % {fullAmt > 0 ? `(Other: ${Math.max(0, 100 - (parseFloat(billSplitPct) || 0))}%)` : ''}
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        placeholder="50"
                        value={billSplitPct}
                        onChange={(e) => {
                          const pVal = e.target.value;
                          setBillSplitPct(pVal);
                          const pNum = parseFloat(pVal);
                          if (fullAmt > 0 && !Number.isNaN(pNum)) {
                            const clamped = Math.min(100, Math.max(0, pNum));
                            setBillMyShare(String(Math.round((fullAmt * clamped) / 100)));
                          }
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">
                        My Total Share ₹ {fullAmt > 0 ? `(auto ${formatINR(myShareNum, true)})` : ''}
                      </label>
                      <input
                        type="number"
                        step="10"
                        placeholder={fullAmt > 0 ? String(Math.round(fullAmt / 2)) : 'e.g. 3000'}
                        value={billMyShare}
                        onChange={(e) => {
                          const sVal = e.target.value;
                          setBillMyShare(sVal);
                          const sNum = parseFloat(sVal);
                          if (fullAmt > 0 && !Number.isNaN(sNum)) {
                            setBillSplitPct(String(Math.round((sNum / fullAmt) * 100)));
                          }
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                      />
                    </div>
                    {billShareMode === 'family-pays-installment' && (
                      <>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">
                            Monthly Payment ₹ {suggestedMonthly > 0 ? `(auto ${formatINR(suggestedMonthly, true)})` : ''}
                          </label>
                          <input
                            type="number"
                            step="10"
                            placeholder={suggestedMonthly > 0 ? String(suggestedMonthly) : 'e.g. 2000'}
                            value={billInstallment}
                            onChange={(e) => setBillInstallment(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Already Paid This Cycle ₹</label>
                          <input
                            type="number"
                            step="100"
                            placeholder="0"
                            value={billCyclePaid}
                            onChange={(e) => setBillCyclePaid(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs font-mono-num text-white focus:outline-none"
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="flex flex-wrap items-end justify-between gap-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1 max-w-md">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Category</label>
                  <select
                    value={billCategory}
                    onChange={(e) => {
                      setBillCategory(e.target.value);
                      setBillSubCategory('');
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c} className="bg-[#12151E]">
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Sub-Category (optional)</label>
                  <select
                    value={billSubCategory}
                    onChange={(e) => setBillSubCategory(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white focus:outline-none"
                  >
                    <option value="" className="bg-[#12151E]">All {billCategory}</option>
                    {(subCategoriesMap[billCategory] || []).map((sub) => (
                      <option key={sub} value={sub} className="bg-[#12151E]">
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowBillForm(false);
                    setEditingBillId(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/5 text-xs text-slate-400"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs">
                  {editingBillId ? 'Update Bill' : 'Save Bill'}
                </button>
              </div>
            </div>
          </form>
        )}

        {recurringBills.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            No recurring bills detected yet. Click <strong>+ Add Bill</strong> to set up monthly, bi-monthly (Current/Sewage), or yearly (Insurance) bills.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recurringBills.map((bill) => {
              const catStyle = getCategoryIcon(bill.category, 'expense', 'w-3.5 h-3.5', customCategoryIcons);
              const myShareVal = bill.myShareAmount ?? (bill.shareMode === 'regular' ? bill.amount : Math.round((bill.amount / 2) * 100) / 100);
              const otherShareVal = Math.max(0, Math.round((bill.amount - myShareVal) * 100) / 100);
              const isInstallmentPlan =
                bill.shareMode === 'family-pays-installment' &&
                myShareVal > 0 &&
                bill.payableNow < myShareVal;
              const cyclePct = isInstallmentPlan ? Math.min(100, (bill.cyclePaidSoFar / myShareVal) * 100) : 0;
              const cycleRemaining = isInstallmentPlan ? Math.max(0, Math.round((myShareVal - bill.cyclePaidSoFar) * 100) / 100) : 0;
              const linkedGroup = bill.splitGroupId ? splitGroups.find((g) => g.id === bill.splitGroupId) : undefined;
              const matchedBucket = paydayPlan?.envelopes.find((env) =>
                doesTransactionMatchEnvelope(
                  {
                    account: bill.account,
                    type: 'expense',
                    category: bill.category,
                    subCategory: bill.subCategory,
                    notes: bill.name,
                  },
                  env
                )
              );
              const matchedBucketStatus =
                matchedBucket && paydayPlan
                  ? computeEnvelopeMonthStatus(paydayPlan, matchedBucket.id, activeMonth, transactions)
                  : null;
              const billConfigPayload: RecurringBillConfig = {
                id: bill.id,
                name: bill.name,
                category: bill.category,
                subCategory: bill.subCategory,
                amount: bill.amount,
                account: bill.account,
                frequency: bill.frequency,
                anchorMonth: bill.anchorMonth,
                isCustom: bill.isCustom,
                shareMode: bill.shareMode,
                sharedWith: bill.sharedWith,
                splitGroupId: bill.splitGroupId,
                myShareAmount: bill.myShareAmount,
                installmentAmount: bill.installmentAmount,
                cyclePaidSoFar: bill.cyclePaidSoFar,
                cyclePostedToSplits: bill.cyclePostedToSplits,
                updatedAt: new Date().toISOString(),
              };

              return (
                <div
                  key={bill.id}
                  className={`p-3 rounded-xl border space-y-2.5 transition ${
                    bill.dueThisMonth
                      ? 'bg-[#0B0D12] border-white/8'
                      : 'bg-[#0B0D12]/60 border-white/5 opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${catStyle.bg} ${catStyle.text}`}>
                        {catStyle.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-slate-100 truncate">{bill.name}</span>
                          {bill.fromPaydayBucket && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 shrink-0">
                              Payday Bucket
                            </span>
                          )}
                          {bill.shareMode !== 'regular' && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 shrink-0">
                              {bill.shareMode === 'i-pay-split'
                                ? `Split · ${bill.sharedWith || 'Family'}`
                                : `Paid by ${bill.sharedWith || 'Family'}`}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {bill.category}
                          {bill.subCategory ? ` › ${bill.subCategory}` : ''}
                          {linkedGroup ? ` · Group: ${linkedGroup.name}` : ''}
                        </div>
                        {matchedBucket && matchedBucketStatus && (
                          <div className="text-[10px] text-emerald-400/90 font-mono-num truncate">
                            Bucket: {matchedBucket.label} ({formatINR(matchedBucketStatus.remaining, true)} left)
                          </div>
                        )}
                        <div className="text-[11px] text-slate-400 font-mono-num">
                          {bill.shareMode === 'i-pay-split' ? (
                            <>
                              Full {formatINR(bill.amount, true)} · Mine {formatINR(myShareVal, true)} ·{' '}
                              <span className="text-emerald-400">{bill.sharedWith || 'Family'} owes {formatINR(otherShareVal, true)}</span>
                            </>
                          ) : bill.shareMode === 'family-pays-installment' ? (
                            <>
                              <strong className="text-white">{formatINR(bill.payableNow, true)}/mo</strong>
                              {bill.amount > bill.payableNow && (
                                <span> · Policy {formatINR(bill.amount, true)}</span>
                              )}
                            </>
                          ) : (
                            <>
                              ~{formatINR(bill.amount)}
                              {bill.frequency !== 'monthly' && (
                                <span> ({formatINR(bill.monthlyEquivalent, true)}/mo)</span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBillId(bill.id);
                          setBillName(bill.name);
                          setBillCategory(bill.category);
                          setBillSubCategory(bill.subCategory || '');
                          setBillAmount(String(bill.amount));
                          setBillAccount(bill.account);
                          setBillFreq(bill.frequency);
                          setBillAnchorMonth(String(bill.anchorMonth));
                          setBillIsCustom(bill.isCustom);
                          setBillShareMode(bill.shareMode);
                          setBillSharedWith(bill.sharedWith || '');
                          setBillSplitGroupId(bill.splitGroupId || '');
                          setBillSplitPct(
                            bill.amount > 0 && bill.myShareAmount !== undefined
                              ? String(Math.round((bill.myShareAmount / bill.amount) * 100))
                              : '50'
                          );
                          setBillMyShare(bill.myShareAmount !== undefined ? String(bill.myShareAmount) : '');
                          setBillInstallment(bill.installmentAmount !== undefined ? String(bill.installmentAmount) : '');
                          setBillCyclePaid(String(bill.cyclePaidSoFar || 0));
                          setBillCyclePosted(Boolean(bill.cyclePostedToSplits));
                          setShowBillForm(true);
                        }}
                        title="Edit bill & split settings"
                        className="p-1 text-slate-400 hover:text-emerald-400"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {bill.isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            onSaveRecurringBills(recurringBillConfigs.filter((c) => c.id !== bill.id))
                          }
                          title="Remove custom bill"
                          className="p-1 text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Annual / Cycle Repayment Progress Bar for Family-Paid Installment Bills */}
                  {isInstallmentPlan && (
                    <div className="p-2 rounded-lg bg-[#12151E] border border-white/6 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono-num">
                        <span className="text-slate-400">
                          Repaid <strong className="text-emerald-400">{formatINR(bill.cyclePaidSoFar, true)}</strong> / {formatINR(myShareVal, true)}
                        </span>
                        <span className="text-slate-300 font-semibold">
                          {cycleRemaining > 0 ? `${formatINR(cycleRemaining, true)} left` : 'Cycle Complete ✓'}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all"
                          style={{ width: `${cyclePct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        {!bill.cyclePostedToSplits && onPostBillCycleToSplits ? (
                          <button
                            type="button"
                            onClick={() => onPostBillCycleToSplits(billConfigPayload, activeMonth)}
                            className="text-indigo-300 hover:text-indigo-200 underline"
                          >
                            Post {formatINR(myShareVal, true)} share to Splits
                          </button>
                        ) : (
                          <span className="text-emerald-400/80">Synced with Splits ✓</span>
                        )}
                        {bill.cyclePaidSoFar > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              upsertBillConfig({
                                ...billConfigPayload,
                                cyclePaidSoFar: 0,
                                cyclePostedToSplits: false,
                              })
                            }
                            title="Reset cycle for next policy year"
                            className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
                          >
                            <RotateCcw className="w-2.5 h-2.5" /> New Cycle
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Frequency quick selector + Due status / Pay button */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/6">
                    <select
                      value={bill.frequency}
                      onChange={(e) => {
                        const nextFreq = e.target.value as BillFrequency;
                        upsertBillConfig({
                          ...billConfigPayload,
                          frequency: nextFreq,
                        });
                      }}
                      title="Change bill frequency"
                      className="px-2 py-0.5 rounded-lg bg-[#12151E] border border-white/10 text-[10px] font-semibold text-indigo-300 focus:outline-none"
                    >
                      {(Object.keys(FREQUENCY_META) as BillFrequency[]).map((f) => (
                        <option key={f} value={f} className="bg-[#12151E]">
                          {FREQUENCY_META[f].short}
                        </option>
                      ))}
                    </select>

                    {bill.paidThisMonth ? (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 shrink-0">
                        Paid
                      </span>
                    ) : bill.dueThisMonth ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (onPayRecurringBill) {
                            onPayRecurringBill(billConfigPayload, activeMonth);
                          } else {
                            onQuickPayRecurring(
                              bill.account,
                              bill.category,
                              bill.payableNow,
                              `${formatMonthLabel(activeMonth)} ${bill.name}`,
                              bill.subCategory
                            );
                          }
                        }}
                        className="text-[10px] font-semibold px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 shrink-0 transition"
                      >
                        {bill.shareMode === 'i-pay-split'
                          ? `Pay ${formatINR(bill.payableNow, true)} + Split`
                          : bill.shareMode === 'family-pays-installment'
                          ? `Pay ${formatINR(bill.payableNow, true)} + Sync`
                          : 'Pay Now'}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 font-mono-num shrink-0">
                        <CalendarClock className="w-3 h-3 text-slate-500" />
                        Next: {bill.nextDueLabel}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
};
