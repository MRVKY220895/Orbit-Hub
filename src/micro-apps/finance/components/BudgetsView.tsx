import React from 'react';
import { Trophy, Send } from 'lucide-react';
import { PaydayPlanView } from './PaydayPlanView';
import { useBudgetsView, type BudgetsViewProps } from './budgets/useBudgetsView';
import { BudgetsGoalsSection } from './budgets/BudgetsGoalsSection';
import { BudgetsRecurringBillsSection } from './budgets/BudgetsRecurringBillsSection';

export const BudgetsView: React.FC<BudgetsViewProps> = (props) => {
  const ctx = useBudgetsView(props);
  const { accounts, activeMonth, categories, customAccountIcons, customCategoryIcons, onExecutePaydayTransfer, onLogSalaryIncome, onOpenCategoryLedger, onQuickPayRecurring, onSavePaydayPlan, onUpdateAccountMeta, paydayPlan, pendingPaydayCount, sectionTab, setSectionTab, subCategoriesMap, transactions } = ctx;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-1 p-1 rounded-xl bg-orbit-card border border-white/8">
          <button
            type="button"
            onClick={() => setSectionTab('bills')}
            className={`flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
              sectionTab === 'bills'
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" /> Bills &amp; Goals
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('payday')}
            className={`flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
              sectionTab === 'payday'
                ? 'bg-indigo-500/20 text-indigo-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Send className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Buckets &amp; Payday</span>
            <span className="hidden sm:inline">Account Buckets &amp; Payday Split</span>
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
          onUpdateAccountMeta={onUpdateAccountMeta}
          onOpenCategoryLedger={onOpenCategoryLedger || (() => {})}
        />
      ) : (
        <>
          <BudgetsGoalsSection ctx={ctx} />
          <BudgetsRecurringBillsSection ctx={ctx} />
        </>
      )}
    </div>
  );
};
