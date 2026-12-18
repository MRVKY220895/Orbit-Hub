import React, { useMemo, useRef, useState } from 'react';
import { orbitConfirm, orbitAlert } from '../../../shell/ConfirmDialog';
import { compressImageFileToDataUrl } from '../../../core/imageCompress';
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
  Pencil,
  X,
  CalendarCheck2,
  Calculator,
  FilePlus2,
} from 'lucide-react';
import { InvoiceCreatorModal } from './InvoiceCreatorModal';
import type {
  HomeStaffMember,
  InvoiceRecord,
  StaffLeaveRecord,
  StaffLeaveType,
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

export function getCalendarDaysInMonth(monthKey: string): number {
  const match = /^(\d{4})-(\d{2})$/.exec((monthKey || '').trim());
  if (!match) return 30;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return 30;
  return new Date(year, month, 0).getDate();
}

export function computeMonthlyStaffSalary(member: HomeStaffMember, monthKey: string) {
  const defaultDays = getCalendarDaysInMonth(monthKey);
  const workingDays = Math.max(
    1,
    member.workingDaysPerMonth && member.workingDaysPerMonth > 0
      ? member.workingDaysPerMonth
      : defaultDays
  );
  const perDayRate = (member.monthlySalary || 0) / workingDays;
  const monthLeaves = (member.leaveRecords || []).filter((l) => l.date.startsWith(monthKey));

  let paidLeaveDays = 0;
  let deductedLeaveDays = 0;
  let sickDays = 0;
  let plannedDays = 0;

  for (const l of monthLeaves) {
    const weight = l.type === 'half_day' ? 0.5 : 1;
    if (l.type === 'sick') sickDays += weight;
    if (l.type === 'planned') plannedDays += weight;
    if (l.salaryImpact === 'included') {
      paidLeaveDays += weight;
    } else {
      deductedLeaveDays += weight;
    }
  }

  const allowedPaid = member.allowedPaidLeavesPerMonth ?? 2;
  const extraUnpaidFromPaidBucket = Math.max(0, paidLeaveDays - allowedPaid);
  const totalBillableDeductionDays = deductedLeaveDays + extraUnpaidFromPaidBucket;
  const deductionAmount = Math.round(totalBillableDeductionDays * perDayRate);
  const netPayable = Math.max(0, Math.round((member.monthlySalary || 0) - deductionAmount));
  const totalLeaveDays = paidLeaveDays + deductedLeaveDays;
  const presentDays = Math.max(0, workingDays - totalLeaveDays);

  return {
    workingDays,
    perDayRate,
    monthLeaves,
    paidLeaveDays,
    deductedLeaveDays,
    sickDays,
    plannedDays,
    allowedPaid,
    totalBillableDeductionDays,
    deductionAmount,
    netPayable,
    presentDays,
  };
}

const LEAVE_LABELS: Record<StaffLeaveType, string> = {
  sick: 'Sick Leave',
  planned: 'Planned Leave',
  unplanned: 'Unplanned',
  half_day: 'Half Day (0.5d)',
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
  const [selectedMonth, setSelectedMonth] = useState(todayIso.slice(0, 7));
  const defaultAccount = accounts[0] || 'Primary Bank';

  // ---- Subscription Form + Edit ----
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [subName, setSubName] = useState('');
  const [subCat, setSubCat] = useState<SubscriptionItem['category']>('OTT / Streaming');
  const [subAmount, setSubAmount] = useState('');
  const [subCycle, setSubCycle] = useState<SubscriptionItem['billingCycle']>('monthly');
  const [subRenewal, setSubRenewal] = useState(todayIso);
  const [subAccount, setSubAccount] = useState(defaultAccount);
  const [subUrl, setSubUrl] = useState('');

  // ---- Home Staff Form + Edit ----
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<HomeStaffMember['role']>('Maid / Housekeeping');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffUpi, setStaffUpi] = useState('');
  const [staffSalary, setStaffSalary] = useState('');
  const [staffPayDay, setStaffPayDay] = useState('1');
  const [staffAllowedLeaves, setStaffAllowedLeaves] = useState('2');
  const [staffAccount, setStaffAccount] = useState(defaultAccount);

  // Per-staff leave entry UI state (default to 'deducted' so salary math reflects immediately; toggleable to 'included' anytime)
  const [expandedAttendanceId, setExpandedAttendanceId] = useState<string | null>(null);
  const [leaveDate, setLeaveDate] = useState(todayIso);
  const [leaveEndDate, setLeaveEndDate] = useState('');
  const [leaveType, setLeaveType] = useState<StaffLeaveType>('planned');
  const [leaveImpact, setLeaveImpact] = useState<'included' | 'deducted'>('deducted');
  const [leaveNote, setLeaveNote] = useState('');

  // ---- Invoice Form + Edit ----
  const [editingInvId, setEditingInvId] = useState<string | null>(null);
  const [invNo, setInvNo] = useState('');
  const [invVendor, setInvVendor] = useState('');
  const [invCat, setInvCat] = useState('Bills');
  const [invAmount, setInvAmount] = useState('');
  const [invIssue, setInvIssue] = useState(todayIso);
  const [invDue, setInvDue] = useState('');
  const [invStatus, setInvStatus] = useState<InvoiceRecord['status']>('unpaid');
  const [invFile, setInvFile] = useState<{ name: string; dataUrl: string } | null>(null);
  const invFileRef = useRef<HTMLInputElement>(null);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [creatorStaff, setCreatorStaff] = useState<{
    member: HomeStaffMember;
    netSalary: number;
    deduction: number;
  } | null>(null);

  const monthlySubBurn = useMemo(
    () => subscriptions.reduce((sum, s) => sum + monthlyEquivalent(s), 0),
    [subscriptions]
  );
  const monthlyStaffNetBurn = useMemo(
    () =>
      homeStaff
        .filter((s) => s.active)
        .reduce((sum, s) => sum + computeMonthlyStaffSalary(s, selectedMonth).netPayable, 0),
    [homeStaff, selectedMonth]
  );
  const unpaidInvoicesTotal = useMemo(
    () => invoices.filter((i) => i.status === 'unpaid').reduce((sum, i) => sum + (i.amount || 0), 0),
    [invoices]
  );

  // ---- Subscription handlers ----
  const resetSubForm = () => {
    setEditingSubId(null);
    setSubName('');
    setSubCat('OTT / Streaming');
    setSubAmount('');
    setSubCycle('monthly');
    setSubRenewal(todayIso);
    setSubAccount(defaultAccount);
    setSubUrl('');
  };

  const handleSaveSub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim() || !Number(subAmount)) return;
    if (editingSubId) {
      onSaveSubscriptions(
        subscriptions.map((s) =>
          s.id === editingSubId
            ? {
                ...s,
                name: subName.trim(),
                category: subCat,
                amount: Number(subAmount),
                billingCycle: subCycle,
                nextRenewalDate: subRenewal || todayIso,
                account: subAccount || defaultAccount,
                url: subUrl.trim() || undefined,
                updatedAt: new Date().toISOString(),
              }
            : s
        )
      );
    } else {
      const item: SubscriptionItem = {
        id: `sub_${Date.now().toString(36)}`,
        name: subName.trim(),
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
    }
    resetSubForm();
  };

  const startEditSub = (s: SubscriptionItem) => {
    setEditingSubId(s.id);
    setSubName(s.name);
    setSubCat(s.category);
    setSubAmount(String(s.amount));
    setSubCycle(s.billingCycle);
    setSubRenewal(s.nextRenewalDate);
    setSubAccount(s.account || defaultAccount);
    setSubUrl(s.url || '');
  };

  // ---- Home Staff handlers ----
  const resetStaffForm = () => {
    setEditingStaffId(null);
    setStaffName('');
    setStaffRole('Maid / Housekeeping');
    setStaffPhone('');
    setStaffUpi('');
    setStaffSalary('');
    setStaffPayDay('1');
    setStaffAllowedLeaves('2');
    setStaffAccount(defaultAccount);
  };

  const handleSaveStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !Number(staffSalary)) return;
    if (editingStaffId) {
      onSaveHomeStaff(
        homeStaff.map((m) =>
          m.id === editingStaffId
            ? {
                ...m,
                name: staffName.trim(),
                role: staffRole,
                phone: staffPhone.trim() || undefined,
                upiId: staffUpi.trim() || undefined,
                monthlySalary: Number(staffSalary),
                payDay: Math.min(31, Math.max(1, Number(staffPayDay) || 1)),
                allowedPaidLeavesPerMonth: Math.max(0, Number(staffAllowedLeaves) || 0),
                account: staffAccount || defaultAccount,
                updatedAt: new Date().toISOString(),
              }
            : m
        )
      );
    } else {
      const member: HomeStaffMember = {
        id: `staff_${Date.now().toString(36)}`,
        name: staffName.trim(),
        role: staffRole,
        phone: staffPhone.trim() || undefined,
        upiId: staffUpi.trim() || undefined,
        monthlySalary: Number(staffSalary),
        payDay: Math.min(31, Math.max(1, Number(staffPayDay) || 1)),
        allowedPaidLeavesPerMonth: Math.max(0, Number(staffAllowedLeaves) || 0),
        workingDaysPerMonth: 30,
        account: staffAccount || defaultAccount,
        active: true,
        leaveRecords: [],
        payments: [],
        updatedAt: new Date().toISOString(),
      };
      onSaveHomeStaff([member, ...homeStaff]);
    }
    resetStaffForm();
  };

  const startEditStaff = (m: HomeStaffMember) => {
    setEditingStaffId(m.id);
    setStaffName(m.name);
    setStaffRole(m.role);
    setStaffPhone(m.phone || '');
    setStaffUpi(m.upiId || '');
    setStaffSalary(String(m.monthlySalary));
    setStaffPayDay(String(m.payDay));
    setStaffAllowedLeaves(String(m.allowedPaidLeavesPerMonth ?? 2));
    setStaffAccount(m.account || defaultAccount);
  };

  const handleAddLeaveRecord = (memberId: string) => {
    if (!leaveDate) return;
    // Support both single day and bulk date range (From -> To)
    const start = new Date(`${leaveDate}T00:00:00`);
    const end = leaveEndDate && leaveEndDate >= leaveDate ? new Date(`${leaveEndDate}T00:00:00`) : start;
    const dates: string[] = [];
    const cursor = new Date(start);
    let safety = 0;
    while (cursor <= end && safety < 31) {
      const y = cursor.getFullYear();
      const mo = String(cursor.getMonth() + 1).padStart(2, '0');
      const d = String(cursor.getDate()).padStart(2, '0');
      dates.push(`${y}-${mo}-${d}`);
      cursor.setDate(cursor.getDate() + 1);
      safety++;
    }
    const newRecords: StaffLeaveRecord[] = dates.map((dt, idx) => ({
      id: `lv_${Date.now().toString(36)}_${idx}`,
      date: dt,
      type: leaveType,
      salaryImpact: leaveImpact,
      note: leaveNote.trim() || undefined,
    }));
    const dateSet = new Set(dates);
    onSaveHomeStaff(
      homeStaff.map((m) =>
        m.id === memberId
          ? {
              ...m,
              leaveRecords: [
                ...newRecords,
                ...(m.leaveRecords || []).filter((x) => !dateSet.has(x.date)),
              ].sort((a, b) => b.date.localeCompare(a.date)),
              updatedAt: new Date().toISOString(),
            }
          : m
      )
    );
    setLeaveEndDate('');
    setLeaveNote('');
  };

  const handleToggleDayInMonthGrid = (memberId: string, isoDate: string) => {
    onSaveHomeStaff(
      homeStaff.map((m) => {
        if (m.id !== memberId) return m;
        const existing = (m.leaveRecords || []).find((x) => x.date === isoDate);
        if (existing) {
          return {
            ...m,
            leaveRecords: (m.leaveRecords || []).filter((x) => x.date !== isoDate),
            updatedAt: new Date().toISOString(),
          };
        }
        const rec: StaffLeaveRecord = {
          id: `lv_${Date.now().toString(36)}_${isoDate}`,
          date: isoDate,
          type: leaveType,
          salaryImpact: leaveImpact,
          note: leaveNote.trim() || undefined,
        };
        return {
          ...m,
          leaveRecords: [rec, ...(m.leaveRecords || [])].sort((a, b) => b.date.localeCompare(a.date)),
          updatedAt: new Date().toISOString(),
        };
      })
    );
  };

  const handleClearMonthLeaves = async (memberId: string) => {
    if (!(await orbitConfirm({ title: 'Clear Leaves', message: `Clear all leaves marked in ${selectedMonth}?`, confirmLabel: 'Clear' }))) return;
    onSaveHomeStaff(
      homeStaff.map((m) =>
        m.id === memberId
          ? {
              ...m,
              leaveRecords: (m.leaveRecords || []).filter((x) => !x.date.startsWith(selectedMonth)),
              updatedAt: new Date().toISOString(),
            }
          : m
      )
    );
  };

  const handleToggleLeaveImpact = (memberId: string, leaveId: string) => {
    onSaveHomeStaff(
      homeStaff.map((m) =>
        m.id === memberId
          ? {
              ...m,
              leaveRecords: (m.leaveRecords || []).map((l) =>
                l.id === leaveId
                  ? { ...l, salaryImpact: l.salaryImpact === 'included' ? 'deducted' : 'included' }
                  : l
              ),
              updatedAt: new Date().toISOString(),
            }
          : m
      )
    );
  };

  const handleRemoveLeaveRecord = (memberId: string, leaveId: string) => {
    onSaveHomeStaff(
      homeStaff.map((m) =>
        m.id === memberId
          ? {
              ...m,
              leaveRecords: (m.leaveRecords || []).filter((l) => l.id !== leaveId),
              updatedAt: new Date().toISOString(),
            }
          : m
      )
    );
  };

  const handlePayStaffForMonth = (member: HomeStaffMember) => {
    const alreadyPaid = member.payments.some((p) => p.monthKey === selectedMonth);
    if (alreadyPaid) return;
    const calc = computeMonthlyStaffSalary(member, selectedMonth);
    const payment = {
      id: `pay_${Date.now().toString(36)}`,
      monthKey: selectedMonth,
      amount: calc.netPayable,
      paidDate: todayIso,
      note:
        calc.deductionAmount > 0
          ? `Base ${formatMoney(member.monthlySalary, currency)} − Leave Deduction ${formatMoney(calc.deductionAmount, currency)}`
          : 'Full salary (no deductions)',
      loggedToLedger: true,
    };
    onSaveHomeStaff(
      homeStaff.map((m) =>
        m.id === member.id
          ? { ...m, payments: [payment, ...m.payments], updatedAt: new Date().toISOString() }
          : m
      )
    );
    onLogExpenseToLedger({
      amount: calc.netPayable,
      category: 'Home Staff',
      subCategory: member.role,
      account: member.account || defaultAccount,
      notes: `${member.name} (${member.role}) — ${selectedMonth} Net Salary${
        calc.deductionAmount > 0 ? ` (after ₹${calc.deductionAmount} leave deduction)` : ''
      }`,
    });
  };

  // ---- Invoice handlers ----
  const resetInvForm = () => {
    setEditingInvId(null);
    setInvNo('');
    setInvVendor('');
    setInvCat('Bills');
    setInvAmount('');
    setInvIssue(todayIso);
    setInvDue('');
    setInvStatus('unpaid');
    setInvFile(null);
  };

  const handleSaveInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invVendor.trim() || !Number(invAmount)) return;
    if (editingInvId) {
      onSaveInvoices(
        invoices.map((inv) =>
          inv.id === editingInvId
            ? {
                ...inv,
                invoiceNo: invNo.trim() || undefined,
                vendor: invVendor.trim(),
                category: invCat.trim() || 'Bills',
                amount: Number(invAmount),
                issueDate: invIssue || todayIso,
                dueDate: invDue || undefined,
                status: invStatus,
                attachmentName: invFile?.name ?? inv.attachmentName,
                attachmentDataUrl: invFile?.dataUrl ?? inv.attachmentDataUrl,
                updatedAt: new Date().toISOString(),
              }
            : inv
        )
      );
    } else {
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
    }
    resetInvForm();
  };

  const startEditInvoice = (inv: InvoiceRecord) => {
    setEditingInvId(inv.id);
    setInvNo(inv.invoiceNo || '');
    setInvVendor(inv.vendor);
    setInvCat(inv.category);
    setInvAmount(String(inv.amount));
    setInvIssue(inv.issueDate);
    setInvDue(inv.dueDate || '');
    setInvStatus(inv.status);
    setInvFile(
      inv.attachmentDataUrl
        ? { name: inv.attachmentName || 'Attachment', dataUrl: inv.attachmentDataUrl }
        : null
    );
  };

  const handleInvoiceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      orbitAlert('Please attach a receipt/invoice under 4 MB.', 'warn');
      return;
    }
    try {
      const processed = await compressImageFileToDataUrl(file, { maxDim: 1400, quality: 0.8 });
      if (processed.sizeBytes > 2 * 1024 * 1024) {
        orbitAlert('Please attach a smaller file (under 2 MB after compression).', 'warn');
        return;
      }
      setInvFile({ name: file.name, dataUrl: processed.dataUrl });
    } catch {
      orbitAlert('Could not read the selected file.', 'warn');
    }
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

      {/* Sub-Tab Bar + Month Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2">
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
                className="px-3 py-1.5 rounded-xl bg-[#12151E] border border-white/10 text-xs text-white"
              />
            </div>
          )}
        </div>
      </div>

      {/* ================= SUBSCRIPTIONS ================= */}
      {subTab === 'subscriptions' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveSub}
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
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <div className="sm:col-span-2 flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {editingSubId ? 'Update Sub' : 'Add Sub'}
              </button>
              {editingSubId && (
                <button
                  type="button"
                  onClick={resetSubForm}
                  className="px-3 py-2 rounded-xl bg-white/8 text-slate-300 text-xs cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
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
                      <ArrowUpRight className="w-3 h-3" /> Log Payment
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
                    <div className="ml-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditSub(s)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
                        title="Edit Subscription"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSaveSubscriptions(subscriptions.filter((x) => x.id !== s.id))}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ================= HOME STAFF + ATTENDANCE & SALARY CALCULATOR ================= */}
      {subTab === 'staff' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveStaff}
            className="p-4 rounded-2xl bg-[#12151E] border border-white/8 grid grid-cols-1 sm:grid-cols-6 gap-3"
          >
            <label className="sm:col-span-2 flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Staff Name</span>
              <input
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="e.g. Lakshmi"
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                required
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Role</span>
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as HomeStaffMember['role'])}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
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
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Monthly Salary</span>
              <input
                type="number"
                min="1"
                value={staffSalary}
                onChange={(e) => setStaffSalary(e.target.value)}
                placeholder="e.g. 5000"
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
                required
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pay Day (1–31)</span>
              <input
                type="number"
                min="1"
                max="31"
                value={staffPayDay}
                onChange={(e) => setStaffPayDay(e.target.value)}
                placeholder="1"
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Free Paid Leaves / Mo</span>
              <input
                type="number"
                min="0"
                max="15"
                value={staffAllowedLeaves}
                onChange={(e) => setStaffAllowedLeaves(e.target.value)}
                placeholder="2"
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Phone (Optional)</span>
              <input
                value={staffPhone}
                onChange={(e) => setStaffPhone(e.target.value)}
                placeholder="Phone number"
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              />
            </label>
            <label className="sm:col-span-2 flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">UPI ID (Optional)</span>
              <input
                value={staffUpi}
                onChange={(e) => setStaffUpi(e.target.value)}
                placeholder="name@upi"
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pay From Account</span>
              <select
                value={staffAccount}
                onChange={(e) => setStaffAccount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
              >
                {(accounts.length > 0 ? accounts : [defaultAccount]).map((acc) => (
                  <option key={acc} value={acc}>
                    {acc}
                  </option>
                ))}
              </select>
            </label>
            <div className="sm:col-span-2 flex items-end gap-2">
              <button
                type="submit"
                className="flex-1 px-3 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer h-[34px]"
              >
                <Plus className="w-3.5 h-3.5" /> {editingStaffId ? 'Update Staff' : 'Add Staff'}
              </button>
              {editingStaffId && (
                <button
                  type="button"
                  onClick={resetStaffForm}
                  className="px-3 py-2 rounded-xl bg-white/8 text-slate-300 text-xs cursor-pointer h-[34px]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3">
            {homeStaff.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                No home staff added yet. Track attendance, Sick/Planned leaves (Paid vs Deducted), automatic net salary calculation &amp; 1-click ledger payouts!
              </div>
            ) : (
              homeStaff.map((m) => {
                const paidThisMonth = m.payments.some((p) => p.monthKey === selectedMonth);
                const calc = computeMonthlyStaffSalary(m, selectedMonth);
                const isExpanded = expandedAttendanceId === m.id;
                return (
                  <div key={m.id} className="p-4 rounded-2xl bg-[#12151E] border border-white/10 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{m.name}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/15 text-indigo-300">
                            {m.role}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/8 text-slate-300">
                            {calc.presentDays}/{calc.workingDays} days present
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 flex flex-wrap items-center gap-2.5">
                          <span>Pay Day: {m.payDay}th</span>
                          <span>Free Paid Leaves: {calc.allowedPaid}/mo</span>
                          {m.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {m.phone}
                            </span>
                          )}
                          {m.upiId && <span className="font-mono text-emerald-300">{m.upiId}</span>}
                        </div>
                      </div>

                      {/* Auto Salary Breakdown Pill */}
                      <div className="text-right bg-[#0B0D12] px-3.5 py-2 rounded-xl border border-white/8">
                        <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center justify-end gap-1">
                          <Calculator className="w-3 h-3 text-emerald-400" />
                          Net Payable ({selectedMonth})
                        </div>
                        <div className="text-lg font-extrabold text-emerald-400">
                          {formatMoney(calc.netPayable, currency)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Base {formatMoney(m.monthlySalary, currency)}
                          {calc.deductionAmount > 0 ? (
                            <span className="text-rose-400">
                              {' '}− {formatMoney(calc.deductionAmount, currency)} ({calc.totalBillableDeductionDays}d cut)
                            </span>
                          ) : (
                            <span className="text-emerald-300"> · No deductions</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/6">
                      {paidThisMonth ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-[11px] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Paid for {selectedMonth}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePayStaffForMonth(m)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          Pay Net {formatMoney(calc.netPayable, currency)} &amp; Log Expense
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setExpandedAttendanceId(isExpanded ? null : m.id)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 border cursor-pointer ${
                          isExpanded
                            ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300'
                            : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        <CalendarCheck2 className="w-3.5 h-3.5" />
                        Attendance &amp; Leaves ({calc.monthLeaves.length} in {selectedMonth})
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setCreatorStaff({
                            member: m,
                            netSalary: calc.netPayable,
                            deduction: calc.deductionAmount,
                          });
                          setCreatorOpen(true);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <FilePlus2 className="w-3.5 h-3.5" /> Salary Slip
                      </button>

                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditStaff(m)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
                          title="Edit Staff"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSaveHomeStaff(homeStaff.filter((x) => x.id !== m.id))}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                          title="Delete Staff"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Expandable Attendance & Bulk / Planned Leave Marking Panel */}
                    {isExpanded && (
                      <div className="p-3.5 rounded-xl bg-[#0B0D12] border border-indigo-500/25 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-bold text-indigo-300">
                            Bulk Attendance &amp; Planned Leave ({m.name} · {formatMoney(calc.perDayRate, currency)}/day)
                          </div>
                          {calc.monthLeaves.length > 0 && (
                            <button
                              type="button"
                              onClick={() => handleClearMonthLeaves(m.id)}
                              className="text-[10px] font-semibold text-rose-400 hover:underline cursor-pointer"
                            >
                              Clear All in {selectedMonth}
                            </button>
                          )}
                        </div>

                        {/* Bulk Date Range + Leave Type + Salary Impact */}
                        <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
                          <label className="flex flex-col gap-1">
                            <span className="text-[9px] font-bold uppercase text-slate-400">From Date</span>
                            <input
                              type="date"
                              value={leaveDate}
                              onChange={(e) => setLeaveDate(e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white"
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="text-[9px] font-bold uppercase text-slate-400">To Date (Bulk Range)</span>
                            <input
                              type="date"
                              value={leaveEndDate}
                              min={leaveDate}
                              onChange={(e) => setLeaveEndDate(e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white"
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="text-[9px] font-bold uppercase text-slate-400">Leave Type</span>
                            <select
                              value={leaveType}
                              onChange={(e) => {
                                const nextType = e.target.value as StaffLeaveType;
                                setLeaveType(nextType);
                                setLeaveImpact(nextType === 'sick' ? 'included' : 'deducted');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-slate-200"
                            >
                              <option value="planned">Planned Leave</option>
                              <option value="sick">Sick Leave</option>
                              <option value="unplanned">Unplanned Absent</option>
                              <option value="half_day">Half Day (0.5d)</option>
                            </select>
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="text-[9px] font-bold uppercase text-slate-400">Salary Impact</span>
                            <select
                              value={leaveImpact}
                              onChange={(e) => setLeaveImpact(e.target.value as 'included' | 'deducted')}
                              className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-slate-200"
                            >
                              <option value="included">Paid / Included</option>
                              <option value="deducted">Deducted</option>
                            </select>
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="text-[9px] font-bold uppercase text-slate-400">Reason / Note</span>
                            <input
                              value={leaveNote}
                              onChange={(e) => setLeaveNote(e.target.value)}
                              placeholder="Optional note"
                              className="px-2.5 py-1.5 rounded-lg bg-[#12151E] border border-white/10 text-xs text-white"
                            />
                          </label>
                          <div className="flex items-end">
                            <button
                              type="button"
                              onClick={() => handleAddLeaveRecord(m.id)}
                              className="w-full px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs cursor-pointer h-[32px]"
                            >
                              {leaveEndDate && leaveEndDate > leaveDate ? '+ Mark Range' : '+ Mark Leave'}
                            </button>
                          </div>
                        </div>

                        {/* Interactive Bulk Month Attendance Grid (Click any day to toggle leave) */}
                        <div className="space-y-1.5 pt-1">
                          <div className="text-[10px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
                            <span>
                              Quick Bulk Tap Grid ({selectedMonth}) — tap any day to toggle{' '}
                              <strong className="text-indigo-300">{LEAVE_LABELS[leaveType]}</strong>
                            </span>
                            <span className="flex items-center gap-2 text-[9px]">
                              <span className="text-emerald-400">● Present</span>
                              <span className="text-indigo-300">● Planned</span>
                              <span className="text-amber-300">● Sick</span>
                              <span className="text-rose-400">● Absent/Half</span>
                            </span>
                          </div>
                          <div className="grid grid-cols-7 sm:grid-cols-11 gap-1">
                            {Array.from({ length: getCalendarDaysInMonth(selectedMonth) }, (_, idx) => {
                              const dayNum = idx + 1;
                              const iso = `${selectedMonth}-${String(dayNum).padStart(2, '0')}`;
                              const lv = (m.leaveRecords || []).find((x) => x.date === iso);
                              const tileCls = !lv
                                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/20'
                                : lv.type === 'planned'
                                ? 'bg-indigo-500/25 border-indigo-400/50 text-indigo-200'
                                : lv.type === 'sick'
                                ? 'bg-amber-500/25 border-amber-400/50 text-amber-200'
                                : 'bg-rose-500/25 border-rose-400/50 text-rose-200';
                              return (
                                <button
                                  key={iso}
                                  type="button"
                                  onClick={() => handleToggleDayInMonthGrid(m.id, iso)}
                                  title={
                                    lv
                                      ? `${iso}: ${LEAVE_LABELS[lv.type]} (${lv.salaryImpact}) — click to mark Present`
                                      : `${iso}: Present — click to mark ${LEAVE_LABELS[leaveType]}`
                                  }
                                  className={`py-1 rounded-lg border text-[10px] font-mono-num font-bold transition cursor-pointer ${tileCls}`}
                                >
                                  {dayNum}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {calc.monthLeaves.length === 0 ? (
                          <div className="text-[11px] text-slate-500">
                            Full attendance in {selectedMonth} — no leaves marked.
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {calc.monthLeaves.map((lv) => (
                              <div
                                key={lv.id}
                                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#12151E] border border-white/6 text-xs"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-white font-semibold">{lv.date}</span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/8 text-slate-200">
                                    {LEAVE_LABELS[lv.type]}
                                  </span>
                                  {lv.note && <span className="text-slate-400 text-[11px]">· {lv.note}</span>}
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleLeaveImpact(m.id, lv.id)}
                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                                      lv.salaryImpact === 'included'
                                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                                        : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                                    }`}
                                    title="Click to toggle Paid vs Deducted"
                                  >
                                    {lv.salaryImpact === 'included' ? '✓ Paid (Included)' : '− Deducted'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveLeaveRecord(m.id, lv.id)}
                                    className="text-slate-500 hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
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
            onSubmit={handleSaveInvoice}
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
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer truncate"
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
            <div className="sm:col-span-2 flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {editingInvId ? 'Update Invoice' : 'Add Invoice'}
              </button>
              {editingInvId && (
                <button
                  type="button"
                  onClick={resetInvForm}
                  className="px-3 py-2 rounded-xl bg-white/8 text-slate-300 text-xs cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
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
                      onClick={() => startEditInvoice(inv)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
                      title="Edit Invoice"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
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
