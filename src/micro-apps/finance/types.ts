export type TransactionType = 'income' | 'expense' | 'transfer';
export type CategoryKind = 'need' | 'want' | 'savings';

export type LineItemQtyUnit =
  | ''
  | 'kg'
  | 'g'
  | 'L'
  | 'ml'
  | 'nos'
  | 'pkt'
  | 'doz'
  | 'btl'
  | 'box'
  | 'bag';

export interface TransactionLineItem {
  id: string;
  name: string;
  qtyValue?: number;
  qtyUnit?: LineItemQtyUnit;
  /** Formatted quantity string e.g. "1 kg", "500 g", "2 pkt" */
  qty?: string;
  /** Optional unit price */
  unitPrice?: number;
  /** Line total amount in active currency */
  price: number;
  /** Linked GroceryPantryItem ID when synced with Life Desk -> Home & Shop */
  groceryItemId?: string;
  /** Optional category matching GroceryCategory for pantry sync */
  groceryCategory?: string;
}

export interface Transaction {
  id: string;
  /** ISO 8601 timestamp e.g. 2025-04-30T14:03:00.000Z */
  timestamp: string;
  /** Display time string preserved for exact CSV round-trip e.g. "Apr 30, 2025 2:03 PM" */
  displayTime: string;
  type: TransactionType;
  amount: number;
  category: string;
  /** Optional sub-category under parent category e.g. Food -> Milk, Bills -> Electricity */
  subCategory?: string;
  /** Primary account (for income/expense) or Source account (for transfer) */
  account: string;
  /** Destination account (only for transfer) */
  toAccount?: string;
  /** Optional Bank/Wallet account whose budget bucket funds this Credit Card expense (use '__none__' for Card Only) */
  bucketAccount?: string;
  notes: string;
  /** Optional itemized receipt breakdown (e.g. vegetables, grocery items, bill lines) */
  items?: TransactionLineItem[];
  /** Sync metadata for conflict-free multi-device merge */
  updatedAt: string;
  deletedAt?: string;
}

export type CreditCardNetwork = 'Visa' | 'Mastercard' | 'RuPay' | 'Amex' | 'Other';

export interface AccountMeta {
  name: string;
  openingBalance: number;
  color: string;
  group: 'bank' | 'savings' | 'credit_card' | 'loan' | 'wallet';
  note?: string;
  /** Credit Card specific settings (used when group === 'credit_card') */
  creditLimit?: number;
  statementDay?: number; // 1..31
  dueDay?: number; // 1..31
  last4?: string;
  network?: CreditCardNetwork;
  /** If 'keep_unallocated', cash above bucket reserves is intentionally held as an Unallocated Fund / Buffer */
  unallocatedPolicy?: 'auto' | 'keep_unallocated';
  unallocatedNote?: string;
  /** Default monthly bucket rollover policy for this account (default true). When false, buckets reset to ₹0 carry-in & ignore startingBalance unless overridden per bucket. */
  defaultRollover?: boolean;
  updatedAt: string;
  /** Sync tombstone so deleted/renamed-away empty accounts are never resurrected by Cloud Sync */
  deletedAt?: string;
}

export interface CategoryBudget {
  category: string;
  monthlyLimit: number;
  updatedAt: string;
}

export interface CustomIconConfig {
  iconKey: string;
  colorKey: string;
}

export interface SalaryContributor {
  id: string;
  name: string;
  sourceAccount?: string;
  originalSalary: number;
  budgetedShare: number;
}

export interface BudgetEnvelopeItem {
  id: string;
  label: string;
  /** Target bank account where this budget lives */
  account: string;
  /** Matching ledger category to track actual spend */
  category: string;
  /** Optional sub-category for precise bucket tracking (e.g. Bills -> Internet, Food -> Milk) */
  subCategory?: string;
  /** Default monthly allocated amount in INR */
  amount: number;
  /** 'transfer' = move to another account on payday; 'stay' = stays in hub account; 'direct' = direct expense/payout */
  mode: 'transfer' | 'stay' | 'direct';
  /** Tri-state rollover: undefined = follow account defaultRollover (default true), true = always rollover, false = always reset monthly (ignores carry-in & startingBalance). */
  rollover?: boolean;
  /** Optional opening accumulated balance carried into this bucket */
  startingBalance?: number;
  /** Optional multi-month bill cycle (e.g. 6 = pay every 6 months while saving `amount` monthly). Default 1. */
  cycleMonths?: 1 | 2 | 3 | 6 | 12;
}

export interface PaydayPlan {
  hubAccount: string;
  /** Daily UPI outflow limit per bank account in INR (default ₹1,00,000) */
  upiDailyLimit?: number;
  /** Maps destination account -> source account to balance UPI load across salary accounts */
  transferSourceOverrides?: Record<string, string>;
  contributors: SalaryContributor[];
  envelopes: BudgetEnvelopeItem[];
  /** Tracks which account transfers/payouts/salaries were marked done per month */
  completedTransfers: Record<string, string[]>;
  /** Exact ISO timestamp when each transfer/payout was marked done: { "2026-12": { "transfer::Primary Bank": "2026-12-14T15:30:00Z" } } */
  completedTimestamps?: Record<string, Record<string, string>>;
  /** Month-specific envelope amount overrides: { "2026-12": { "env_gold": 0 } } */
  monthlyOverrides?: Record<string, Record<string, number>>;
  /** Step-by-step guide customization: include direct payouts in guide (default true) */
  runbookIncludePayouts?: boolean;
  /** Custom ordered keys for step-by-step guide (e.g. "transfer::Primary Bank", "direct::env_rent") */
  runbookOrder?: string[];
  /** Hidden keys excluded from the step-by-step guide */
  runbookHiddenKeys?: string[];
  updatedAt: string;
}

export type BillFrequency = 'monthly' | 'bimonthly' | 'quarterly' | 'half-yearly' | 'yearly';

export type BillShareMode = 'regular' | 'i-pay-split' | 'family-pays-installment';

export interface RecurringBillConfig {
  /** Key: category name for auto-detected bills, or unique id for custom bills */
  id: string;
  name: string;
  category: string;
  /** Optional sub-category for precise bill matching (e.g. Bills › Rent, Bills › Electricity) */
  subCategory?: string;
  /** Full bill amount for the billing cycle (e.g. ₹6,000 ACT Internet or ₹40,000 Parent Insurance) */
  amount: number;
  account: string;
  frequency: BillFrequency;
  /** Anchor due month (1-12, e.g. 1 = Jan/Mar/May... for bimonthly, 5 = May for yearly) */
  anchorMonth: number;
  /** Optional due day of month (1-31) */
  dueDay?: number;
  /** True if user manually created this bill rather than auto-detected from transactions */
  isCustom?: boolean;
  /** Shared bill mode: regular (my bill), i-pay-split (I pay full & split), or family-pays-installment (family pays full & I repay monthly/share) */
  shareMode?: BillShareMode;
  /** Family member name for shared bills (e.g. "Partner") */
  sharedWith?: string;
  /** Linked SplitGroup ID in Splits tab (auto-created if not selected) */
  splitGroupId?: string;
  /** My share of the full cycle bill in INR (e.g. ₹3,000 of ₹6,000, or ₹24,000 of ₹40,000) */
  myShareAmount?: number;
  /** Monthly installment / share I pay for 'family-pays-installment' (e.g. ₹2,000/mo or ₹300/mo) */
  installmentAmount?: number;
  /** Cumulative amount I have repaid in the current cycle (for annual/periodic progress bar) */
  cyclePaidSoFar?: number;
  /** Tracks whether the current cycle's full family-paid bill was posted into Splits */
  cyclePostedToSplits?: boolean;
  /** Explicit map of YYYY-MM -> ISO timestamp when this bill was marked/logged paid */
  paidMonths?: Record<string, string>;
  updatedAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  kind: 'savings' | 'debt';
  targetAmount: number;
  /** Optional linked account whose live balance tracks progress, or manual currentAmount */
  linkedAccount?: string;
  /** Optional linked category whose cumulative total tracks progress (e.g. Gold savings) */
  linkedCategory?: string;
  manualAmount?: number;
  monthlyContribution: number;
  updatedAt: string;
}

export interface SipHolding {
  id: string;
  fundName: string;
  category: 'Index / Large Cap' | 'Flexi Cap' | 'Mid Cap' | 'Small Cap' | 'ELSS Tax Saver' | 'Debt / Liquid';
  owner: string;
  monthlySip: number;
  sipDay: number;
  investedAmount: number;
  currentValue: number;
  debitAccount?: string;
}

export interface OtherAsset {
  id: string;
  name: string;
  assetClass: 'Gold' | 'EPF / PPF' | 'Fixed Deposit' | 'Stocks' | 'Real Estate / Other';
  owner: string;
  investedAmount: number;
  currentValue: number;
  note?: string;
  /** Optional account filter: only auto-sync purchases debited from this account */
  linkedAccount?: string;
  /** Optional keyword override matched against transaction category/sub-category/notes */
  linkedKeyword?: string;
  /** Transaction IDs already synced into investedAmount/currentValue (prevents double counting) */
  lastSyncedTxnIds?: string[];
}

export interface LiabilityItem {
  id: string;
  name: string;
  lender?: string;
  accountNo?: string;
  originalAmount?: number;
  principalPaid?: number;
  interestPaid?: number;
  outstandingPrincipal: number;
  monthlyEmi: number;
  interestRate: number;
  totalTenureMonths?: number;
  installmentsPaid?: number;
  installmentsRemaining?: number;
  startDate?: string;
  nextDueDate?: string;
  maturityDate?: string;
  statementAsOfDate?: string;
  bouncedCount?: number;
  /** Account or Credit Card name from which the monthly EMI is debited / charged */
  paymentAccount?: string;
  /** Tracks which months (YYYY-MM -> txnId) have already been logged & synced so EMIs never double-count */
  lastPaidMonths?: Record<string, string>;
  owner: string;
}

export interface InsuranceDocument {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface InsurancePolicy {
  id: string;
  name: string;
  kind:
    | 'Term Life'
    | 'Personal Health'
    | 'Health'
    | 'Parents Health'
    | 'Vehicle'
    | 'Financial / ULIP'
    | 'Home / Property'
    | 'Critical Illness';
  categoryGroup?: 'Personal Health' | 'Family Health' | 'Financial Protection' | 'Asset / Vehicle';
  provider?: string;
  policyNumber?: string;
  nominee?: string;
  sumAssured: number;
  annualPremium: number;
  paymentFrequency?: 'Monthly' | 'Quarterly' | 'Half-Yearly' | 'Annual';
  monthlyPremium?: number;
  renewalMonth: string;
  startDate?: string; // YYYY-MM-DD
  expiryDate?: string; // YYYY-MM-DD
  nextPaymentDate?: string; // YYYY-MM-DD
  paymentReminderDays?: number;
  expiryReminderDays?: number;
  autoSyncReminders?: boolean;
  documents?: InsuranceDocument[];
  notes?: string;
  coveredPerson: string;
  /** Optional debit account used for quick Pay Premium and auto-match preference */
  paymentAccount?: string;
  /** Map of billing period key (e.g. 2027-01, 2027-Q1, 2027-H1, 2027) -> synced transaction ID */
  lastPaidPeriods?: Record<string, string>;
}

export interface WealthProfile {
  householdName: string;
  members: Array<{ name: string; role: string }>;
  expectedSipReturnPct: number;
  sips: SipHolding[];
  assets: OtherAsset[];
  liabilities: LiabilityItem[];
  insurances: InsurancePolicy[];
  updatedAt: string;
}

export interface SplitExpense {
  id: string;
  title: string;
  amount: number;
  paidBy: string;
  date: string;
  splitMode: 'equal' | 'exact' | 'percent';
  /** Exact INR share owed by each participating member */
  shares: Record<string, number>;
  notes?: string;
  syncedToFinance?: boolean;
  syncedAccount?: string;
  syncedCategory?: string;
  syncedMode?: 'full' | 'my-share';
}

export interface SplitSettlement {
  id: string;
  from: string;
  to: string;
  amount: number;
  date: string;
  note?: string;
  syncedToFinance?: boolean;
  syncedAccount?: string;
}

export interface SplitContact {
  id: string;
  name: string;
  upiId?: string;
  phone?: string;
}

export interface SplitGroup {
  id: string;
  name: string;
  tag: 'Movies' | 'Trip' | 'Food & Dining' | 'Outing' | 'Shared Bills' | 'Other';
  date: string;
  /** Member names; the first member (default "Me") represents the current user */
  members: string[];
  myName: string;
  upiId?: string;
  expenses: SplitExpense[];
  settlements: SplitSettlement[];
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionItem {
  id: string;
  name: string;
  provider?: string;
  category: 'OTT / Streaming' | 'Cloud & Software' | 'Telecom & Internet' | 'Fitness & Health' | 'News & Music' | 'Other';
  amount: number;
  billingCycle: 'monthly' | 'bimonthly' | 'quarterly' | 'half-yearly' | 'yearly' | 'custom';
  /** Number of months between renewals when billingCycle === 'custom' (1..60) */
  customCycleMonths?: number;
  /** YYYY-MM-DD — the upcoming renewal / next billing date */
  nextRenewalDate: string;
  account?: string;
  status: 'active' | 'paused' | 'cancelled';
  url?: string;
  notes?: string;
  autoSyncCalendar?: boolean;
  updatedAt: string;
}

export interface StaffPaymentLog {
  id: string;
  /** YYYY-MM */
  monthKey: string;
  amount: number;
  paidDate: string;
  note?: string;
  loggedToLedger?: boolean;
}

export type StaffLeaveType = 'sick' | 'planned' | 'unplanned' | 'half_day';

export interface StaffLeaveRecord {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  type: StaffLeaveType;
  /** 'included' = Paid leave (no salary cut); 'deducted' = Cut from monthly salary */
  salaryImpact: 'included' | 'deducted';
  note?: string;
}

export interface HomeStaffMember {
  id: string;
  name: string;
  role: 'Maid / Housekeeping' | 'Cook' | 'Driver' | 'Gardener' | 'Watchman / Security' | 'Car Wash' | 'Tutor / Care' | 'Other';
  phone?: string;
  upiId?: string;
  monthlySalary: number;
  /** 1..31 */
  payDay: number;
  /** Free paid leaves allowed per month before deductions apply (default 2) */
  allowedPaidLeavesPerMonth?: number;
  /** Working days divisor for per-day rate (default 30) */
  workingDaysPerMonth?: number;
  account?: string;
  active: boolean;
  leavesThisMonth?: number;
  leaveRecords?: StaffLeaveRecord[];
  notes?: string;
  payments: StaffPaymentLog[];
  updatedAt: string;
}

export interface InvoiceRecord {
  id: string;
  invoiceNo?: string;
  vendor: string;
  category: string;
  amount: number;
  /** YYYY-MM-DD */
  issueDate: string;
  /** YYYY-MM-DD */
  dueDate?: string;
  status: 'unpaid' | 'paid' | 'warranty';
  paymentRef?: string;
  notes?: string;
  /** Optional small receipt/invoice file (PDF/image data URL) */
  attachmentName?: string;
  attachmentDataUrl?: string;
  loggedToLedger?: boolean;
  updatedAt: string;
}

export interface FinanceDatabase {
  version: number;
  currency: string;
  transactions: Transaction[];
  accounts: AccountMeta[];
  budgets: CategoryBudget[];
  customCategories: string[];
  /** Parent Category -> list of Sub-Categories e.g. { "Food": ["Milk", "Grocery", "Dining"] } */
  subCategories?: Record<string, string[]>;
  archivedCategories?: string[];
  categoryKinds?: Record<string, CategoryKind>;
  customCategoryIcons?: Record<string, CustomIconConfig>;
  customAccountIcons?: Record<string, CustomIconConfig>;
  paydayPlan?: PaydayPlan;
  goals?: SavingsGoal[];
  recurringBills?: RecurringBillConfig[];
  wealthProfile?: WealthProfile;
  splitGroups?: SplitGroup[];
  splitContacts?: SplitContact[];
  subscriptions?: SubscriptionItem[];
  homeStaff?: HomeStaffMember[];
  invoices?: InvoiceRecord[];
  /** Map of oldAccountName -> { to: newAccountName, at: ISO timestamp } so Cloud Sync never resurrects renamed accounts */
  renamedAccounts?: Record<string, { to: string; at: string }>;
  updatedAt: string;
}
