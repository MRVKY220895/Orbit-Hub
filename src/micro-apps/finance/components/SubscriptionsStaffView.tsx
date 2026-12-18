import React from 'react';
import { Repeat, Users, FileText, FilePlus2 } from 'lucide-react';
import { InvoiceCreatorModal } from './InvoiceCreatorModal';
import { useSubStaff, type SubscriptionsStaffViewProps } from './substaff/useSubStaff';
import { formatMoney } from './substaff/subStaffMeta';
import { SubStaffSubscriptionsTab } from './substaff/SubStaffSubscriptionsTab';
import { SubStaffPayrollTab } from './substaff/SubStaffPayrollTab';
import { SubStaffInvoicesTab } from './substaff/SubStaffInvoicesTab';
export { getCalendarDaysInMonth, computeMonthlyStaffSalary } from './substaff/subStaffMeta';

export const SubscriptionsStaffView: React.FC<SubscriptionsStaffViewProps> = (props) => {
  const ctx = useSubStaff(props);
  const { creatorOpen, creatorStaff, currency, homeStaff, invoices, monthlyStaffNetBurn, monthlySubBurn, onSaveInvoices, selectedMonth, setCreatorOpen, setCreatorStaff, setSelectedMonth, setSubTab, subTab, subscriptions, unpaidInvoicesTotal } = ctx;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-orbit-card border border-white/8">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Active Subscriptions Burn
          </div>
          <div className="text-2xl font-extrabold text-emerald-400 mt-1">
            {formatMoney(monthlySubBurn, currency)}
            <span className="text-xs font-medium text-slate-400"> / mo</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {subscriptions.filter((s) => s.status === 'active').length} active ·{' '}
            {formatMoney(monthlySubBurn * 12, currency)} / yr · Synced to Calendar
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-orbit-card border border-white/8">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Net Home Staff Payroll ({selectedMonth})
          </div>
          <div className="text-2xl font-extrabold text-indigo-400 mt-1">
            {formatMoney(monthlyStaffNetBurn, currency)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {homeStaff.filter((s) => s.active).length} active staff ·{' '}
            {homeStaff.filter((s) => s.active && s.payments.some((p) => p.monthKey === selectedMonth)).length} paid
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-orbit-card border border-white/8">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Unpaid Invoices &amp; Bills
          </div>
          <div className="text-2xl font-extrabold text-amber-400 mt-1">
            {formatMoney(unpaidInvoicesTotal, currency)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {invoices.filter((i) => i.status === 'unpaid').length} pending · {invoices.length} total tracked
          </div>
        </div>
      </div>

      {/* Sub-Tab Bar + Month Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 p-1 rounded-2xl bg-orbit-card border border-white/8 w-fit">
          <button
            type="button"
            onClick={() => setSubTab('subscriptions')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subTab === 'subscriptions'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            Subscriptions ({subscriptions.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('staff')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subTab === 'staff'
                ? 'bg-indigo-500/20 text-indigo-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Home Staff &amp; Attendance ({homeStaff.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('invoices')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subTab === 'invoices'
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Invoices &amp; Receipts ({invoices.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCreatorStaff(null);
              setCreatorOpen(true);
            }}
            className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/35 text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" /> Create Invoice / Salary Slip
          </button>
          {subTab === 'staff' && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Month:</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-orbit-card border border-white/10 text-xs text-white"
              />
            </div>
          )}
        </div>
      </div>
      <SubStaffSubscriptionsTab ctx={ctx} />
      <SubStaffPayrollTab ctx={ctx} />
      <SubStaffInvoicesTab ctx={ctx} />
      <InvoiceCreatorModal
        isOpen={creatorOpen}
        currency={currency}
        homeStaff={homeStaff}
        initialStaff={creatorStaff?.member || null}
        initialNetSalary={creatorStaff?.netSalary}
        initialDeduction={creatorStaff?.deduction}
        initialMonth={selectedMonth}
        onClose={() => setCreatorOpen(false)}
        onSaveToTracker={(rec) => {
          onSaveInvoices([rec, ...invoices]);
          setSubTab('invoices');
        }}
      />
    </div>
  );
};
