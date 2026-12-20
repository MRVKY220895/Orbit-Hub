import { useMemo, useState } from 'react';
import { computeEnvelopeMonthStatus, createDefaultPaydayPlan, getMonthKey } from '../../store';
import type { ComputedAccount } from '../../store';
import type { DateRangeFilter } from '../DateRangeBar';
import type { CategoryBudget, CustomIconConfig, PaydayPlan, RecurringBillConfig, Transaction } from '../../types';
import { BILL_FREQ_MONTHS } from './overviewMeta';

export interface OverviewViewProps {
  transactions: Transaction[];
  allTransactions: Transaction[];
  accounts: ComputedAccount[];
  paydayPlan?: PaydayPlan;
  budgets?: CategoryBudget[];
  recurringBills?: RecurringBillConfig[];
  dateRange: DateRangeFilter;
  customCategoryIcons?: Record<string, CustomIconConfig>;
  customAccountIcons?: Record<string, CustomIconConfig>;
  onEditTransaction: (t: Transaction) => void;
  onViewAllTransactions: () => void;
  onOpenPayday: () => void;
  onQuickAddPreset: (category: string, account: string) => void;
  onQuickPayBill: (account: string, category: string, amount: number, notes: string, subCategory?: string) => void;
  onPayRecurringBill?: (bill: RecurringBillConfig, activeMonth: string) => void;
  onSelectAccountLedger: (accountName: string) => void;
  onSelectCategoryLedger: (category: string) => void;
}

export function useOverviewView({ transactions, allTransactions, accounts, paydayPlan: incomingPlan, budgets = [], recurringBills = [], dateRange, customCategoryIcons, customAccountIcons, onEditTransaction, onViewAllTransactions, onOpenPayday, onQuickAddPreset, onQuickPayBill, onPayRecurringBill, onSelectAccountLedger, onSelectCategoryLedger }: OverviewViewProps) {
  const plan = incomingPlan || createDefaultPaydayPlan();
  const [showAllEnvelopes, setShowAllEnvelopes] = useState(false);
  const [expandedOverviewAccounts, setExpandedOverviewAccounts] = useState<Record<string, boolean>>({});
  const [showActivityBudgetBadges, setShowActivityBudgetBadges] = useState(true);
  const [envViewMode, setEnvViewMode] = useState<'pie' | 'compact' | 'table'>(() => {
    const saved = localStorage.getItem('orbit_overview_env_view');
    return saved === 'compact' || saved === 'table' ? saved : 'pie';
  });
  const [envFilter, setEnvFilter] = useState<'all' | 'daily' | 'tight' | 'unused'>('all');

  const changeEnvViewMode = (mode: 'pie' | 'compact' | 'table') => {
    setEnvViewMode(mode);
    localStorage.setItem('orbit_overview_env_view', mode);
  };

  const activeMonth =
    dateRange.preset === 'month' && dateRange.month
      ? dateRange.month
      : getMonthKey(allTransactions[0]?.timestamp || new Date().toISOString());

  // Previous month key for Month-over-Month delta badges
  const prevMonthKey = useMemo(() => {
    const [y, m] = activeMonth.split('-').map(Number);
    const d = new Date(y, (m || 1) - 2, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, [activeMonth]);

  const stats = useMemo(() => {
    let income = 0;
    let expense = 0;
    let transfers = 0;
    const catTotals = new Map<string, number>();

    for (const t of transactions) {
      if (t.type === 'income') income += t.amount;
      else if (t.type === 'expense') {
        expense += t.amount;
        catTotals.set(t.category, (catTotals.get(t.category) || 0) + t.amount);
      } else {
        transfers += t.amount;
      }
    }

    // Previous month comparison
    let prevIncome = 0;
    let prevExpense = 0;
    for (const t of allTransactions) {
      if (getMonthKey(t.timestamp) !== prevMonthKey) continue;
      if (t.type === 'income') prevIncome += t.amount;
      else if (t.type === 'expense') prevExpense += t.amount;
    }

    const net = income - expense;
    const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;
    const incomeDeltaPct = prevIncome > 0 ? Math.round(((income - prevIncome) / prevIncome) * 100) : null;
    const expenseDeltaPct = prevExpense > 0 ? Math.round(((expense - prevExpense) / prevExpense) * 100) : null;

    const topCategories = Array.from(catTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return { income, expense, transfers, net, savingsRate, incomeDeltaPct, expenseDeltaPct, topCategories };
  }, [transactions, allTransactions, prevMonthKey]);

  // Budget & Envelope Usage (rollover-aware!) + Upcoming Unpaid Recurring Bills
  const envelopeSummary = useMemo(() => {
    const items = plan.envelopes
      .map((e) => {
        const status = computeEnvelopeMonthStatus(plan, e.id, activeMonth, allTransactions, accounts);
        return { ...e, ...status };
      })
      .filter((e) => e.allocated > 0 || e.carryIn > 0 || e.spent > 0);

    const totalBudget = items.reduce((s, i) => s + i.allocated + i.carryIn, 0);
    const totalUsed = items.reduce((s, i) => s + i.spent, 0);
    const totalRemaining = Math.max(0, totalBudget - totalUsed);
    const usagePct = totalBudget > 0 ? Math.min(100, (totalUsed / totalBudget) * 100) : 0;

    const completed = new Set(plan.completedTransfers[activeMonth] || []);
    const transferDestAccounts = new Set(
      plan.envelopes
        .filter((e) => e.mode === 'transfer' && e.account !== plan.hubAccount && e.amount > 0)
        .map((e) => e.account)
    );
    const pendingTransfers = Array.from(transferDestAccounts).filter(
      (acc) => !completed.has(`transfer::${acc}`)
    ).length;

    const allActiveEnvelopes = [...items].sort((a, b) => b.pct - a.pct);

    // Upcoming unpaid bills strictly synced with Bills & Goals (recurringBills)
    const [, moStr] = activeMonth.split('-');
    const activeMoNum = parseInt(moStr, 10) || new Date().getMonth() + 1;

    const isBillPaid = (bill: RecurringBillConfig) => {
      if (bill.paidMonths?.[activeMonth]) return true;
      const cLow = bill.category.trim().toLowerCase();
      const sLow = (bill.subCategory || '').trim().toLowerCase();
      const nLow = bill.name.trim().toLowerCase();
      for (const t of allTransactions) {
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
          if (nLow && nLow === cLow && tCat === cLow) return true;
          if (nLow && (tCat === nLow || tSub === nLow)) return true;
          if (tCat === cLow && nLow.length >= 3 && tNotes.includes(nLow)) return true;
        }
      }
      return false;
    };

    const upcomingBills = recurringBills
      .filter((b) => {
        const payable =
          b.shareMode === 'family-pays-installment'
            ? b.installmentAmount ?? b.myShareAmount ?? b.amount
            : b.amount;
        if (payable <= 0) return false;
        const interval = BILL_FREQ_MONTHS[b.frequency] || 1;
        const anchor = b.anchorMonth || 1;
        const dueThisMonth =
          b.shareMode === 'family-pays-installment'
            ? true
            : interval === 1 || ((activeMoNum - anchor) % interval + interval) % interval === 0;
        if (!dueThisMonth) return false;
        return !isBillPaid(b);
      })
      .map((b) => {
        const payable =
          b.shareMode === 'family-pays-installment'
            ? b.installmentAmount ?? b.myShareAmount ?? b.amount
            : b.amount;
        return {
          id: b.id,
          label: b.name,
          category: b.category,
          subCategory: b.subCategory,
          account: b.account || accounts[0]?.name || '',
          allocated: payable,
          sharedWith: b.sharedWith,
          shareMode: b.shareMode,
          config: b,
        };
      })
      .sort((a, b) => b.allocated - a.allocated)
      .slice(0, 5);

    return {
      totalBudget,
      totalUsed,
      totalRemaining,
      usagePct,
      pendingTransfers,
      allActiveEnvelopes,
      upcomingBills,
    };
  }, [allTransactions, plan, activeMonth, recurringBills, accounts]);

  const spendSparkline = useMemo(() => {
    const map = new Map<string, { day: string; spend: number }>();
    const expenses = [...transactions]
      .filter((t) => t.type === 'expense')
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    for (const t of expenses) {
      const d = new Date(t.timestamp);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      const prev = map.get(label) || { day: label, spend: 0 };
      prev.spend += t.amount;
      map.set(label, prev);
    }
    return Array.from(map.values()).slice(-14);
  }, [transactions]);

  const totalNetWorth = useMemo(() => accounts.reduce((sum, a) => sum + a.balance, 0), [accounts]);
  const savingsTotal = useMemo(
    () => accounts.filter((a) => a.group === 'savings').reduce((s, a) => s + a.balance, 0),
    [accounts]
  );
  const liquidTotal = totalNetWorth - savingsTotal;
  return {
    accounts,
    activeMonth,
    allTransactions,
    budgets,
    changeEnvViewMode,
    customAccountIcons,
    customCategoryIcons,
    dateRange,
    envFilter,
    envViewMode,
    envelopeSummary,
    expandedOverviewAccounts,
    liquidTotal,
    onEditTransaction,
    onOpenPayday,
    onPayRecurringBill,
    onQuickAddPreset,
    onQuickPayBill,
    onSelectAccountLedger,
    onSelectCategoryLedger,
    onViewAllTransactions,
    plan,
    prevMonthKey,
    savingsTotal,
    setEnvFilter,
    setExpandedOverviewAccounts,
    setShowActivityBudgetBadges,
    setShowAllEnvelopes,
    showActivityBudgetBadges,
    showAllEnvelopes,
    spendSparkline,
    stats,
    totalNetWorth,
    transactions,
  };
}

export type OverviewViewController = ReturnType<typeof useOverviewView>;
