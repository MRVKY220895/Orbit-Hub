import React, { useMemo, useRef, useState } from 'react';
import { getCurrencySymbol } from '../../../../core/currency';
import { orbitConfirm, orbitAlert } from '../../../../shell/ConfirmDialog';
import { compressImageFileToDataUrl } from '../../../../core/imageCompress';
import type { HomeStaffMember, InvoiceRecord, StaffLeaveRecord, StaffLeaveType, SubscriptionItem } from '../../types';
import { computeMonthlyStaffSalary, formatMoney, LEAVE_LABELS, monthlyEquivalent } from './subStaffMeta';

export interface SubscriptionsStaffViewProps {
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

export function useSubStaff({ currency, accounts, subscriptions, homeStaff, invoices, onSaveSubscriptions, onSaveHomeStaff, onSaveInvoices, onLogExpenseToLedger }: SubscriptionsStaffViewProps) {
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
  const [subCustomMonths, setSubCustomMonths] = useState('3');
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
    setSubCustomMonths('3');
    setSubRenewal(todayIso);
    setSubAccount(defaultAccount);
    setSubUrl('');
  };

  const handleSaveSub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim() || !Number(subAmount)) return;
    const customMonths =
      subCycle === 'custom'
        ? Math.min(60, Math.max(1, Math.round(Number(subCustomMonths) || 1)))
        : undefined;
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
                customCycleMonths: customMonths,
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
        customCycleMonths: customMonths,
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
    setSubCustomMonths(String(s.customCycleMonths || 3));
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
        calc.deductionAmount > 0 ? ` (after ${getCurrencySymbol()}${calc.deductionAmount} leave deduction)` : ''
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
  return {
    LEAVE_LABELS,
    accounts,
    creatorOpen,
    creatorStaff,
    currency,
    defaultAccount,
    editingInvId,
    editingStaffId,
    editingSubId,
    expandedAttendanceId,
    handleAddLeaveRecord,
    handleClearMonthLeaves,
    handleInvoiceFile,
    handlePayStaffForMonth,
    handleRemoveLeaveRecord,
    handleSaveInvoice,
    handleSaveStaff,
    handleSaveSub,
    handleToggleDayInMonthGrid,
    handleToggleLeaveImpact,
    homeStaff,
    invAmount,
    invCat,
    invDue,
    invFile,
    invFileRef,
    invNo,
    invStatus,
    invVendor,
    invoices,
    leaveDate,
    leaveEndDate,
    leaveImpact,
    leaveNote,
    leaveType,
    monthlyStaffNetBurn,
    monthlySubBurn,
    onLogExpenseToLedger,
    onSaveHomeStaff,
    onSaveInvoices,
    onSaveSubscriptions,
    resetInvForm,
    resetStaffForm,
    resetSubForm,
    selectedMonth,
    setCreatorOpen,
    setCreatorStaff,
    setExpandedAttendanceId,
    setInvAmount,
    setInvCat,
    setInvDue,
    setInvNo,
    setInvStatus,
    setInvVendor,
    setLeaveDate,
    setLeaveEndDate,
    setLeaveImpact,
    setLeaveNote,
    setLeaveType,
    setSelectedMonth,
    setStaffAccount,
    setStaffAllowedLeaves,
    setStaffName,
    setStaffPayDay,
    setStaffPhone,
    setStaffRole,
    setStaffSalary,
    setStaffUpi,
    setSubAccount,
    setSubAmount,
    setSubCat,
    setSubCustomMonths,
    setSubCycle,
    setSubName,
    setSubRenewal,
    setSubTab,
    setSubUrl,
    staffAccount,
    staffAllowedLeaves,
    staffName,
    staffPayDay,
    staffPhone,
    staffRole,
    staffSalary,
    staffUpi,
    startEditInvoice,
    startEditStaff,
    startEditSub,
    subAccount,
    subAmount,
    subCat,
    subCustomMonths,
    subCycle,
    subName,
    subRenewal,
    subTab,
    subUrl,
    subscriptions,
    unpaidInvoicesTotal,
  };
}

export type SubStaffController = ReturnType<typeof useSubStaff>;
