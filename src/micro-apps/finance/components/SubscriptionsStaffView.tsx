import React, { useMemo, useRef, useState } from 'react';
import {
  Repeat,
  Users,
  FileText,
  Plus,
  Trash2,
  CheckCircle2,
  ExternalLink,
  Calendar,
  ArrowUpRight,
  Paperclip,
  PauseCircle,
  PlayCircle,
  Phone,
} from 'lucide-react';
import type {
  HomeStaffMember,
  InvoiceRecord,
  SubscriptionItem,
} from '../types';

interface SubscriptionsStaffViewProps {
  currency: string;
  accounts: string[];
  subscriptions: SubscriptionItem[];
  homeStaff: HomeStaffMember[];
  invoices: InvoiceRecord[];
  onSaveSubscriptions: (items: SubscriptionItem[]) => void;
  onSaveHomeStaff: (items: HomeStaffMember[]) => void;
  onSaveInvoices: (items: InvoiceRecord[]) => void;
  onLogExpenseToLedger: (payload: {
    amount: number;
    category: string;
    subCategory?: string;
    account: string;
    notes: string;
  }) => void;
}

const formatMoney = (n: number, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(n || 0);

const monthlyEquivalent = (s: SubscriptionItem): number => {
  if (s.status !== 'active') return 0;
  switch (s.billingCycle) {
    case 'quarterly':
      return s.amount / 3;
    case 'half-yearly':
      return s.amount / 6;
    case 'yearly':
      return s.amount / 12;
    default:
      return s.amount;
  }
};

export const SubscriptionsStaffView: React.FC<SubscriptionsStaffViewProps> = ({
  currency,
  accounts,
  subscriptions,
  homeStaff,
  invoices,
  onSaveSubscriptions,
  onSaveHomeStaff,
  onSaveInvoices,
  onLogExpenseToLedger,
}) => {
  const [subTab, setSubTab] = useState<'subscriptions' | 'staff' | 'invoices'>('subscriptions');
  const todayIso = new Date().toISOString().slice(0, 10);
  const currentMonthKey = todayIso.slice(0, 7);
  const defaultAccount = accounts[0] || 'Primary Bank';

  // ---- Subscription Form ----
  const [subName, setSubName] = useState('');
  const [subProvider, setSubProvider] = useState('');
  const [subCat, setSubCat] = useState<SubscriptionItem['category']>('OTT / Streaming');
  const [subAmount, setSubAmount] = useState('');
  const [subCycle, setSubCycle] = useState<SubscriptionItem['billingCycle']>('monthly');
  const [subRenewal, setSubRenewal] = useState(todayIso);
  const [subAccount, setSubAccount] = useState(defaultAccount);
  const [subUrl, setSubUrl] = useState('');

  // ---- Home Staff Form ----
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<HomeStaffMember['role']>('Maid / Housekeeping');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffUpi, setStaffUpi] = useState('');
  const [staffSalary, setStaffSalary] = useState('');
  const [staffPayDay, setStaffPayDay] = useState('1');
  const [staffAccount, setStaffAccount] = useState(defaultAccount);

  // ---- Invoice Form ----
  const [invNo, setInvNo] = useState('');
  const [invVendor, setInvVendor] = useState('');
  const [invCat, setInvCat] = useState('Bills');
  const [invAmount, setInvAmount] = useState('');
  const [invIssue, setInvIssue] = useState(todayIso);
  const [invDue, setInvDue] = useState('');
  const [invStatus, setInvStatus] = useState<InvoiceRecord['status']>('unpaid');
  const [invFile, setInvFile] = useState<{ name: string; dataUrl: string } | null>(null);
  const invFileRef = useRef<HTMLInputElement>(null);

  const monthlySubBurn = useMemo(
    () => subscriptions.reduce((sum, s) => sum + monthlyEquivalent(s), 0),
    [subscriptions]
  );
  const monthlyStaffBurn = useMemo(
    () => homeStaff.filter((s) => s.active).reduce((sum, s) => sum + (s.monthlySalary || 0), 0),
    [homeStaff]
  );
  const unpaidInvoicesTotal = useMemo(
    () => invoices.filter((i) => i.status === 'unpaid').reduce((sum, i) => sum + (i.amount || 0), 0),
    [invoices]
  );

  const handleAddSub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim() || !Number(subAmount)) return;
    const item: SubscriptionItem = {
      id: `sub_${Date.now().toString(36)}`,
      name: subName.trim(),
      provider: subProvider.trim() || undefined,
      category: subCat,
      amount: Number(subAmount),
      billingCycle: subCycle,
      nextRenewalDate: subRenewal || todayIso,
      account: subAccount || defaultAccount,
      status: 'active',
      url: subUrl.trim() || undefined,
      autoSyncCalendar: true,
      updatedAt: new Date().toISOString(),
    };
    onSaveSubscriptions([item, ...subscriptions]);
    setSubName('');
    setSubProvider('');
    setSubAmount('');
    setSubUrl('');
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !Number(staffSalary)) return;
    const member: HomeStaffMember = {
      id: `staff_${Date.now().toString(36)}`,
      name: staffName.trim(),
      role: staffRole,
      phone: staffPhone.trim() || undefined,
      upiId: staffUpi.trim() || undefined,
      monthlySalary: Number(staffSalary),
      payDay: Math.min(31, Math.max(1, Number(staffPayDay) || 1)),
      account: staffAccount || defaultAccount,
      active: true,
      leavesThisMonth: 0,
      payments: [],
      updatedAt: new Date().toISOString(),
    };
    onSaveHomeStaff([member, ...homeStaff]);
    setStaffName('');
    setStaffPhone('');
    setStaffUpi('');
    setStaffSalary('');
  };

  const handlePayStaffThisMonth = (member: HomeStaffMember) => {
    const alreadyPaid = member.payments.some((p) => p.monthKey === currentMonthKey);
    if (alreadyPaid) return;
    const payment = {
      id: `pay_${Date.now().toString(36)}`,
      monthKey: currentMonthKey,
      amount: member.monthlySalary,
      paidDate: todayIso,
      loggedToLedger: true,
    };
    const next = homeStaff.map((m) =>
      m.id === member.id
        ? { ...m, payments: [payment, ...m.payments], updatedAt: new Date().toISOString() }
        : m
    );
    onSaveHomeStaff(next);
    onLogExpenseToLedger({
      amount: member.monthlySalary,
      category: 'Home Staff',
      subCategory: member.role,
      account: member.account || defaultAccount,
      notes: `${member.name} (${member.role}) — ${currentMonthKey} Salary`,
    });
  };

  const handleAddInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invVendor.trim() || !Number(invAmount)) return;
    const rec: InvoiceRecord = {
      id: `inv_${Date.now().toString(36)}`,
      invoiceNo: invNo.trim() || undefined,
      vendor: invVendor.trim(),
      category: invCat.trim() || 'Bills',
      amount: Number(invAmount),
      issueDate: invIssue || todayIso,
      dueDate: invDue || undefined,
      status: invStatus,
      attachmentName: invFile?.name,
      attachmentDataUrl: invFile?.dataUrl,
      loggedToLedger: false,
      updatedAt: new Date().toISOString(),
    };
    onSaveInvoices([rec, ...invoices]);
    setInvNo('');
    setInvVendor('');
    setInvAmount('');
    setInvDue('');
    setInvFile(null);
  };

  const handleInvoiceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('Please attach a receipt/invoice under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setInvFile({ name: file.name, dataUrl: String(reader.result || '') });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-[#12151E] border border-white/8">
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

        <div className="p-4 rounded-2xl bg-[#12151E] border border-white/8">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Monthly Home Staff Payroll
          </div>
          <div className="text-2xl font-extrabold text-indigo-400 mt-1">
            {formatMoney(monthlyStaffBurn, currency)}
            <span className="text-xs font-medium text-slate-400"> / mo</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {homeStaff.filter((s) => s.active).length} active staff ·{' '}
            {homeStaff.filter((s) => s.active && s.payments.some((p) => p.monthKey === currentMonthKey)).length} paid this month
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#12151E] border border-white/8">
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

      {/* Sub-Tab Bar */}
      <div className="flex flex-wrap items-center gap-2 p-1 rounded-2xl bg-[#12151E] border border-white/8 w-fit">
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
          Home Staff ({homeStaff.length})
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

      {/* ================= SUBSCRIPTIONS ================= */}
      {subTab === 'subscriptions' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddSub}
            className="p-4 rounded-2xl bg-[#12151E] border border-white/8 grid grid-cols-1 sm:grid-cols-6 gap-2.5"
          >
            <input
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="Subscription (e.g. Netflix, iCloud)"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              required
            />
            <select
              value={subCat}
              onChange={(e) => setSubCat(e.target.value as SubscriptionItem['category'])}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              <option>OTT / Streaming</option>
              <option>Cloud &amp; Software</option>
              <option>Telecom &amp; Internet</option>
              <option>Fitness &amp; Health</option>
              <option>News &amp; Music</option>
              <option>Other</option>
            </select>
            <input
              type="number"
              min="1"
              value={subAmount}
              onChange={(e) => setSubAmount(e.target.value)}
              placeholder="Amount"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              required
            />
            <select
              value={subCycle}
              onChange={(e) => setSubCycle(e.target.value as SubscriptionItem['billingCycle'])}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="half-yearly">Half-Yearly</option>
              <option value="yearly">Yearly</option>
            </select>
            <input
              type="date"
              value={subRenewal}
              onChange={(e) => setSubRenewal(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            />
            <select
              value={subAccount}
              onChange={(e) => setSubAccount(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              {(accounts.length > 0 ? accounts : [defaultAccount]).map((acc) => (
                <option key={acc} value={acc}>
                  Pay via: {acc}
                </option>
              ))}
            </select>
            <input
              value={subUrl}
              onChange={(e) => setSubUrl(e.target.value)}
              placeholder="Manage URL (optional)"
              className="sm:col-span-3 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Sub
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {subscriptions.length === 0 ? (
              <div className="md:col-span-2 p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                No subscriptions yet. Add Netflix, iCloud, Broadband, Gym, etc. — renewals auto-sync to Calendar &amp; Reminders!
              </div>
            ) : (
              subscriptions.map((s) => (
                <div
                  key={s.id}
                  className={`p-4 rounded-2xl border transition ${
                    s.status === 'active'
                      ? 'bg-[#12151E] border-white/10'
                      : 'bg-[#12151E]/50 border-white/5 opacity-65'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">{s.name}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/8 text-slate-300">
                          {s.category}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-2">
                        <Calendar className="w-3 h-3 text-emerald-400" />
                        Renews: <strong className="text-slate-200">{s.nextRenewalDate}</strong> · {s.billingCycle}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-base font-extrabold text-emerald-400">
                        {formatMoney(s.amount, currency)}
                      </div>
                      <div className="text-[10px] text-slate-500">{s.account || defaultAccount}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-3 pt-2.5 border-t border-white/6">
                    <button
                      type="button"
                      onClick={() =>
                        onLogExpenseToLedger({
                          amount: s.amount,
                          category: 'Subscriptions',
                          subCategory: s.name,
                          account: s.account || defaultAccount,
                          notes: `${s.name} (${s.billingCycle}) renewal`,
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowUpRight className="w-3 h-3" /> Log Payment to Ledger
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveSubscriptions(
                          subscriptions.map((x) =>
                            x.id === s.id
                              ? { ...x, status: x.status === 'active' ? 'paused' : 'active', updatedAt: new Date().toISOString() }
                              : x
                          )
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {s.status === 'active' ? <PauseCircle className="w-3 h-3" /> : <PlayCircle className="w-3 h-3" />}
                      {s.status === 'active' ? 'Pause' : 'Resume'}
                    </button>
                    {s.url && (
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-indigo-300 text-[11px] flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> Manage
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onSaveSubscriptions(subscriptions.filter((x) => x.id !== s.id))}
                      className="ml-auto p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ================= HOME STAFF ================= */}
      {subTab === 'staff' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddStaff}
            className="p-4 rounded-2xl bg-[#12151E] border border-white/8 grid grid-cols-1 sm:grid-cols-6 gap-2.5"
          >
            <input
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="Staff Name (e.g. Lakshmi)"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              required
            />
            <select
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value as HomeStaffMember['role'])}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              <option>Maid / Housekeeping</option>
              <option>Cook</option>
              <option>Driver</option>
              <option>Gardener</option>
              <option>Watchman / Security</option>
              <option>Car Wash</option>
              <option>Tutor / Care</option>
              <option>Other</option>
            </select>
            <input
              type="number"
              min="1"
              value={staffSalary}
              onChange={(e) => setStaffSalary(e.target.value)}
              placeholder="Monthly Salary"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              required
            />
            <input
              type="number"
              min="1"
              max="31"
              value={staffPayDay}
              onChange={(e) => setStaffPayDay(e.target.value)}
              placeholder="Pay Day (1-31)"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <input
              value={staffPhone}
              onChange={(e) => setStaffPhone(e.target.value)}
              placeholder="Phone (optional)"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <input
              value={staffUpi}
              onChange={(e) => setStaffUpi(e.target.value)}
              placeholder="UPI ID (optional)"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <select
              value={staffAccount}
              onChange={(e) => setStaffAccount(e.target.value)}
              className="sm:col-span-3 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              {(accounts.length > 0 ? accounts : [defaultAccount]).map((acc) => (
                <option key={acc} value={acc}>
                  Pay from: {acc}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Staff
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {homeStaff.length === 0 ? (
              <div className="md:col-span-2 p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                No home staff added yet. Track maid, cook, driver, car wash salaries, leaves &amp; 1-click ledger payouts!
              </div>
            ) : (
              homeStaff.map((m) => {
                const paidThisMonth = m.payments.some((p) => p.monthKey === currentMonthKey);
                return (
                  <div key={m.id} className="p-4 rounded-2xl bg-[#12151E] border border-white/10 space-y-2.5">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{m.name}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/15 text-indigo-300">
                            {m.role}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 flex flex-wrap items-center gap-2">
                          <span>Pay Day: {m.payDay}th</span>
                          {m.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {m.phone}
                            </span>
                          )}
                          {m.upiId && <span className="font-mono text-emerald-300">{m.upiId}</span>}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-base font-extrabold text-white">
                          {formatMoney(m.monthlySalary, currency)}
                        </div>
                        <div className="text-[10px] text-slate-500">per month</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/6">
                      {paidThisMonth ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-[11px] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Paid ({currentMonthKey})
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePayStaffThisMonth(m)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                        >
                          <ArrowUpRight className="w-3 h-3" /> Pay {currentMonthKey} &amp; Log Expense
                        </button>
                      )}

                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 text-[11px] text-slate-300">
                        <span>Leaves: {m.leavesThisMonth || 0}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onSaveHomeStaff(
                              homeStaff.map((x) =>
                                x.id === m.id ? { ...x, leavesThisMonth: (x.leavesThisMonth || 0) + 1 } : x
                              )
                            )
                          }
                          className="px-1.5 rounded bg-white/10 hover:bg-white/20 text-white font-bold cursor-pointer"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSaveHomeStaff(
                              homeStaff.map((x) =>
                                x.id === m.id
                                  ? { ...x, leavesThisMonth: Math.max(0, (x.leavesThisMonth || 0) - 1) }
                                  : x
                              )
                            )
                          }
                          className="px-1.5 rounded bg-white/10 hover:bg-white/20 text-white font-bold cursor-pointer"
                        >
                          -
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSaveHomeStaff(homeStaff.filter((x) => x.id !== m.id))}
                        className="ml-auto p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ================= INVOICES & RECEIPTS ================= */}
      {subTab === 'invoices' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddInvoice}
            className="p-4 rounded-2xl bg-[#12151E] border border-white/8 grid grid-cols-1 sm:grid-cols-6 gap-2.5"
          >
            <input
              value={invVendor}
              onChange={(e) => setInvVendor(e.target.value)}
              placeholder="Vendor / Service (e.g. Urban Company, Apple)"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              required
            />
            <input
              value={invNo}
              onChange={(e) => setInvNo(e.target.value)}
              placeholder="Invoice # (optional)"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <input
              type="number"
              min="1"
              value={invAmount}
              onChange={(e) => setInvAmount(e.target.value)}
              placeholder="Amount"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              required
            />
            <select
              value={invStatus}
              onChange={(e) => setInvStatus(e.target.value as InvoiceRecord['status'])}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              <option value="unpaid">Unpaid</option>
              <option value="paid">Paid</option>
              <option value="warranty">Warranty Receipt</option>
            </select>
            <input
              type="date"
              value={invDue}
              onChange={(e) => setInvDue(e.target.value)}
              title="Due Date (optional)"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            />
            <input
              value={invCat}
              onChange={(e) => setInvCat(e.target.value)}
              placeholder="Category (Bills, Repairs, Electronics)"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => invFileRef.current?.click()}
              className="sm:col-span-3 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer truncate"
            >
              <Paperclip className="w-3.5 h-3.5 shrink-0" />
              {invFile ? `Attached: ${invFile.name}` : 'Attach Invoice PDF / Photo (max 2 MB)'}
            </button>
            <input
              ref={invFileRef}
              type="file"
              accept=".pdf,image/*"
              onChange={handleInvoiceFile}
              className="hidden"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Invoice
            </button>
          </form>

          <div className="space-y-2">
            {invoices.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                No invoices or receipts tracked yet. Attach PDF/image receipts and log payments straight to your Ledger!
              </div>
            ) : (
              invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="p-3.5 rounded-2xl bg-[#12151E] border border-white/10 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{inv.vendor}</span>
                      {inv.invoiceNo && (
                        <span className="text-[11px] font-mono text-slate-400">#{inv.invoiceNo}</span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          inv.status === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : inv.status === 'warranty'
                            ? 'bg-indigo-500/15 text-indigo-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {inv.category} · Issued: {inv.issueDate}
                      {inv.dueDate ? ` · Due: ${inv.dueDate}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-white mr-1">
                      {formatMoney(inv.amount, currency)}
                    </span>
                    {inv.attachmentDataUrl && (
                      <a
                        href={inv.attachmentDataUrl}
                        download={inv.attachmentName || `${inv.vendor}-invoice`}
                        className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-xs text-indigo-300 flex items-center gap-1"
                      >
                        <Paperclip className="w-3 h-3" /> File
                      </a>
                    )}
                    {!inv.loggedToLedger && (
                      <button
                        type="button"
                        onClick={() => {
                          onSaveInvoices(
                            invoices.map((x) =>
                              x.id === inv.id ? { ...x, status: 'paid', loggedToLedger: true } : x
                            )
                          );
                          onLogExpenseToLedger({
                            amount: inv.amount,
                            category: inv.category || 'Bills',
                            account: defaultAccount,
                            notes: `Invoice ${inv.invoiceNo ? `#${inv.invoiceNo} ` : ''}— ${inv.vendor}`,
                          });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold cursor-pointer"
                      >
                        Mark Paid &amp; Log
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSaveInvoices(invoices.filter((x) => x.id !== inv.id))}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
