import { loadMicroAppData, saveMicroAppData } from './db';
import { formatMoney, getActiveCurrency } from './currency';
import type { FinanceDatabase } from '../micro-apps/finance/types';
import type { CalendarReminder, TasksDatabase } from '../micro-apps/tasks/types';
import type { TravelDatabase } from '../micro-apps/travel/types';

export interface CrossAppSyncReport {
  insuranceCount: number;
  billsCount: number;
  sipsCount: number;
  loansCount: number;
  goalsCount: number;
  tripsCount: number;
  eventsCount: number;
  totalSynced: number;
  syncedAt: string;
}

function subtractDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() - Math.max(0, days));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function makeMonthlyDateForDay(dayOfMonth: number): string {
  const now = new Date();
  const clamped = Math.min(28, Math.max(1, Math.round(dayOfMonth || 1)));
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

/**
 * Unified Cross-App Sync Engine:
 * Automatically mirrors key dated items from Finances (Insurances, Bills, SIPs, Loans),
 * Life Desk (Goals), and Planner (Trips & Events) into Life Desk Calendar & Reminders
 * without duplicating manual reminders or festivals.
 */
export async function syncAllAppsToCalendar(profileId: string): Promise<CrossAppSyncReport> {
  const [financeDb, tasksDb, travelDb] = await Promise.all([
    loadMicroAppData<FinanceDatabase>(profileId, 'finance'),
    loadMicroAppData<TasksDatabase>(profileId, 'tasks'),
    loadMicroAppData<TravelDatabase>(profileId, 'travel'),
  ]);

  const currentTasks: TasksDatabase = tasksDb || {
    version: 1,
    tasks: [],
    reminders: [],
    updatedAt: new Date().toISOString(),
  };

  const existingReminders = currentTasks.reminders || [];
  const existingById = new Map(existingReminders.map((r) => [r.id, r]));

  // Keep all manual, festival, and gym reminders untouched
  const autoManagedSourceTypes = new Set([
    'insurance',
    'bill',
    'sip',
    'loan',
    'goal',
    'trip',
    'event',
  ]);
  const preserved = existingReminders.filter(
    (r) => !r.sourceType || !autoManagedSourceTypes.has(r.sourceType)
  );

  const generated: CalendarReminder[] = [];
  const cur = financeDb?.currency || getActiveCurrency();
  const fmt = (n: number) => formatMoney(n, cur, { decimals: 0 });
  const nowIso = new Date().toISOString();

  let insuranceCount = 0;
  let billsCount = 0;
  let sipsCount = 0;
  let loansCount = 0;
  let goalsCount = 0;
  let tripsCount = 0;
  let eventsCount = 0;

  const upsertGen = (rem: CalendarReminder) => {
    const prev = existingById.get(rem.id);
    generated.push({
      ...rem,
      done: prev?.done ?? false,
      completedDates: prev?.completedDates ?? [],
      createdAt: prev?.createdAt ?? nowIso,
    });
  };

  // 1. FINANCES -> INSURANCES (Payment Due + Policy Expiry reminders)
  if (financeDb?.wealthProfile?.insurances) {
    for (const pol of financeDb.wealthProfile.insurances) {
      if (pol.autoSyncReminders === false) continue;

      if (pol.nextPaymentDate) {
        const remindDate =
          pol.paymentReminderDays && pol.paymentReminderDays > 0
            ? subtractDays(pol.nextPaymentDate, pol.paymentReminderDays)
            : pol.nextPaymentDate;
        const payAmt =
          pol.paymentFrequency === 'Monthly' && pol.monthlyPremium
            ? pol.monthlyPremium
            : Math.round(pol.annualPremium / (pol.paymentFrequency === 'Quarterly' ? 4 : pol.paymentFrequency === 'Half-Yearly' ? 2 : 1));
        upsertGen({
          id: `rem_ins_pay_${pol.id}`,
          title: `Insurance Pay: ${pol.name} (${fmt(payAmt)})`,
          date: remindDate,
          time: '09:00',
          repeat: pol.paymentFrequency === 'Monthly' ? 'monthly' : 'yearly',
          category: 'bill',
          icon: 'shield',
          sourceType: 'insurance',
          sourceId: pol.id,
          notes: `Policy #${pol.policyNumber || 'N/A'} · Due ${pol.nextPaymentDate} · Covered: ${pol.coveredPerson}`,
          createdAt: nowIso,
        });
        insuranceCount++;
      }

      if (pol.expiryDate) {
        const remindDate =
          pol.expiryReminderDays && pol.expiryReminderDays > 0
            ? subtractDays(pol.expiryDate, pol.expiryReminderDays)
            : pol.expiryDate;
        upsertGen({
          id: `rem_ins_exp_${pol.id}`,
          title: `Policy Renewal/Expiry: ${pol.name}`,
          date: remindDate,
          time: '10:00',
          repeat: 'yearly',
          category: pol.kind.toLowerCase().includes('health') ? 'health' : 'bill',
          icon: 'shield',
          sourceType: 'insurance',
          sourceId: pol.id,
          notes: `Expires on ${pol.expiryDate} · Provider: ${pol.provider || pol.kind} · Sum Assured: ${fmt(pol.sumAssured)}`,
          createdAt: nowIso,
        });
        insuranceCount++;
      }
    }
  }

  // 2. FINANCES -> RECURRING BILLS
  if (financeDb?.recurringBills) {
    for (const bill of financeDb.recurringBills) {
      if (bill.amount <= 0) continue;
      upsertGen({
        id: `rem_bill_${bill.id}`,
        title: `Bill Due: ${bill.name} (${fmt(bill.amount)})`,
        date: makeMonthlyDateForDay(bill.dueDay ?? 1),
        time: '09:30',
        repeat: 'monthly',
        category: 'bill',
        icon: 'bill',
        sourceType: 'bill',
        sourceId: bill.id,
        notes: `Account: ${bill.account} · Category: ${bill.category}`,
        createdAt: nowIso,
      });
      billsCount++;
    }
  }

  // 3. FINANCES -> MONTHLY SIP DEBITS
  if (financeDb?.wealthProfile?.sips) {
    for (const sip of financeDb.wealthProfile.sips) {
      if (!sip.monthlySip || sip.monthlySip <= 0) continue;
      upsertGen({
        id: `rem_sip_${sip.id}`,
        title: `SIP Debit: ${sip.fundName} (${fmt(sip.monthlySip)})`,
        date: makeMonthlyDateForDay(sip.sipDay),
        time: '08:30',
        repeat: 'monthly',
        category: 'bill',
        icon: 'bill',
        sourceType: 'sip',
        sourceId: sip.id,
        notes: `Owner: ${sip.owner} · Account: ${sip.debitAccount || 'Default'}`,
        createdAt: nowIso,
      });
      sipsCount++;
    }
  }

  // 4. FINANCES -> LOAN EMIs
  if (financeDb?.wealthProfile?.liabilities) {
    for (const loan of financeDb.wealthProfile.liabilities) {
      if (!loan.nextDueDate) continue;
      upsertGen({
        id: `rem_loan_${loan.id}`,
        title: `EMI Due: ${loan.name} (${fmt(loan.monthlyEmi)})`,
        date: loan.nextDueDate,
        time: '09:00',
        repeat: 'monthly',
        category: 'bill',
        icon: 'bill',
        sourceType: 'loan',
        sourceId: loan.id,
        notes: `Lender: ${loan.lender || 'Loan'} · Outstanding: ${fmt(loan.outstandingPrincipal)}`,
        createdAt: nowIso,
      });
      loansCount++;
    }
  }

  // 4B. FINANCES -> SUBSCRIPTIONS, HOME STAFF PAYDAYS & UNPAID INVOICES
  if (financeDb?.subscriptions) {
    for (const sub of financeDb.subscriptions) {
      if (sub.status !== 'active' || !sub.nextRenewalDate || sub.autoSyncCalendar === false) continue;
      upsertGen({
        id: `rem_sub_${sub.id}`,
        title: `Subscription Renewal: ${sub.name} (${fmt(sub.amount)})`,
        date: sub.nextRenewalDate,
        time: '09:00',
        repeat: sub.billingCycle === 'monthly' ? 'monthly' : sub.billingCycle === 'yearly' ? 'yearly' : 'none',
        category: 'bill',
        icon: 'bill',
        sourceType: 'bill',
        sourceId: sub.id,
        notes: `${sub.category} · ${
          sub.billingCycle === 'custom'
            ? `Every ${Math.max(1, Number(sub.customCycleMonths) || 1)} mos`
            : sub.billingCycle === 'bimonthly'
            ? 'Every 2 mos'
            : sub.billingCycle
        } · Account: ${sub.account || 'Default'}`,
        createdAt: nowIso,
      });
      billsCount++;
    }
  }

  if (financeDb?.homeStaff) {
    for (const staff of financeDb.homeStaff) {
      if (!staff.active || !staff.payDay) continue;
      upsertGen({
        id: `rem_staff_${staff.id}`,
        title: `Home Staff Salary: ${staff.name} (${staff.role}) — ${fmt(staff.monthlySalary)}`,
        date: makeMonthlyDateForDay(staff.payDay),
        time: '09:30',
        repeat: 'monthly',
        category: 'bill',
        icon: 'bill',
        sourceType: 'bill',
        sourceId: staff.id,
        notes: `${staff.upiId ? `UPI: ${staff.upiId} · ` : ''}${staff.phone ? `Phone: ${staff.phone}` : 'Monthly salary'}`,
        createdAt: nowIso,
      });
      billsCount++;
    }
  }

  if (financeDb?.invoices) {
    for (const inv of financeDb.invoices) {
      if (inv.status !== 'unpaid' || !inv.dueDate) continue;
      upsertGen({
        id: `rem_inv_${inv.id}`,
        title: `Invoice Due: ${inv.vendor} (${fmt(inv.amount)})`,
        date: inv.dueDate,
        time: '10:00',
        repeat: 'none',
        category: 'bill',
        icon: 'bill',
        sourceType: 'bill',
        sourceId: inv.id,
        notes: inv.invoiceNo ? `Invoice #${inv.invoiceNo}` : inv.category,
        createdAt: nowIso,
      });
      billsCount++;
    }
  }

  // 5. LIFE DESK -> GOALS WITH TARGET DATES
  if (currentTasks.goals) {
    for (const goal of currentTasks.goals) {
      if (!goal.targetDate || goal.completed) continue;
      upsertGen({
        id: `rem_goal_${goal.id}`,
        title: `Goal Target: ${goal.title} (${goal.progressPct}%)`,
        date: goal.targetDate,
        time: '09:00',
        repeat: 'none',
        category: goal.category === 'health' ? 'health' : goal.category === 'career' ? 'work' : 'personal',
        icon: 'goal',
        sourceType: 'goal',
        sourceId: goal.id,
        notes: goal.notes || `${goal.horizon === 'short' ? 'Short-term' : 'Long-term'} goal`,
        createdAt: nowIso,
      });
      goalsCount++;
    }
  }

  // 6. PLANNER -> TRIPS & EVENTS
  if (travelDb?.trips) {
    for (const trip of travelDb.trips) {
      if (!trip.startDate) continue;
      upsertGen({
        id: `rem_trip_${trip.id}`,
        title: `Trip: ${trip.title} (${trip.destination})`,
        date: trip.startDate,
        endDate: trip.endDate && trip.endDate >= trip.startDate ? trip.endDate : undefined,
        time: '08:00',
        repeat: 'none',
        category: 'personal',
        icon: 'vacation',
        sourceType: 'trip',
        sourceId: trip.id,
        notes: `Budget: ${fmt(trip.budgetTarget || 0)} · Status: ${trip.status}`,
        createdAt: nowIso,
      });
      tripsCount++;
    }
  }

  if (travelDb?.events) {
    for (const evt of travelDb.events) {
      if (!evt.date) continue;
      upsertGen({
        id: `rem_event_${evt.id}`,
        title: `Event: ${evt.title}`,
        date: evt.date,
        time: '10:00',
        repeat: 'none',
        category: 'birthday',
        icon: 'event',
        sourceType: 'event',
        sourceId: evt.id,
        notes: evt.venue ? `Venue: ${evt.venue}` : 'Planner event',
        createdAt: nowIso,
      });
      eventsCount++;
    }
  }

  const nextTasksDb: TasksDatabase = {
    ...currentTasks,
    reminders: [...generated, ...preserved],
    updatedAt: nowIso,
  };

  await saveMicroAppData(profileId, 'tasks', nextTasksDb);

  return {
    insuranceCount,
    billsCount,
    sipsCount,
    loansCount,
    goalsCount,
    tripsCount,
    eventsCount,
    totalSynced: generated.length,
    syncedAt: nowIso,
  };
}

/**
 * Cross-app helper: Log an expense directly into Orbit Finances from Life Desk (Grocery checkout / Wishlist).
 */
export async function logCrossAppExpenseToFinance(
  profileId: string,
  payload: { amount: number; category: string; subCategory?: string; notes: string }
): Promise<void> {
  if (!payload.amount || payload.amount <= 0) return;
  const financeDb = await loadMicroAppData<FinanceDatabase>(profileId, 'finance');
  if (!financeDb) return;
  const now = new Date();
  const account = financeDb.accounts?.[0]?.name || 'Primary Bank';
  const displayTime = now.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  const txn = {
    id: `txn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now.toISOString(),
    displayTime,
    type: 'expense' as const,
    amount: Math.round(payload.amount * 100) / 100,
    category: payload.category || 'Shopping',
    subCategory: payload.subCategory,
    account,
    notes: payload.notes,
    updatedAt: now.toISOString(),
  };
  await saveMicroAppData<FinanceDatabase>(profileId, 'finance', {
    ...financeDb,
    transactions: [txn, ...(financeDb.transactions || [])],
    updatedAt: now.toISOString(),
  });
}

/**
 * Cross-app helper: Create a Savings Goal in Orbit Finances directly from Life Desk Wishlist.
 */
export async function addCrossAppGoalToFinance(
  profileId: string,
  payload: { name: string; targetAmount: number }
): Promise<void> {
  if (!payload.name.trim() || payload.targetAmount <= 0) return;
  const financeDb = await loadMicroAppData<FinanceDatabase>(profileId, 'finance');
  if (!financeDb) return;
  const cur = financeDb?.currency || getActiveCurrency();
  const fmt = (n: number) => formatMoney(n, cur, { decimals: 0 });
  const nowIso = new Date().toISOString();
  const newGoal = {
    id: `goal_${Date.now().toString(36)}`,
    name: payload.name.trim(),
    kind: 'savings' as const,
    targetAmount: payload.targetAmount,
    manualAmount: 0,
    monthlyContribution: Math.max(500, Math.round(payload.targetAmount / 12)),
    updatedAt: nowIso,
  };
  await saveMicroAppData<FinanceDatabase>(profileId, 'finance', {
    ...financeDb,
    goals: [newGoal, ...(financeDb.goals || [])],
    updatedAt: nowIso,
  });
}
