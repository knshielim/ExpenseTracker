/** All money values are integers in minor units (e.g. sen for MYR). */
export type Minor = number;
export type ISODate = string; // YYYY-MM-DD
export type MonthKey = string; // YYYY-MM

export type AccountType = 'cash' | 'bank' | 'ewallet' | 'credit' | 'savings' | 'investment';
export interface Account {
  id: string;
  name: string;
  type: AccountType;
  currency: string;
  openingBalance: Minor;
  /** credit cards only */
  creditLimit?: Minor;
  color: string;
  icon: string;
  archived: boolean;
  order: number;
}

export type TxType = 'expense' | 'income' | 'transfer';
export interface Split {
  categoryId: string;
  amount: Minor;
}
export interface Transaction {
  id: string;
  type: TxType;
  /** amount in the transaction currency, always positive */
  amount: Minor;
  currency: string;
  /** multiply amount by fxRate to get the base-currency amount (1 when same currency) */
  fxRate?: number;
  accountId: string;
  toAccountId?: string;
  categoryId: string;
  splits?: Split[];
  payee?: string;
  note?: string;
  tags: string[];
  date: ISODate;
  time?: string;
  receiptId?: string;
  recurringId?: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export interface Category {
  id: string;
  name: string;
  type: 'expense' | 'income';
  parentId?: string;
  icon: string;
  color: string;
  order: number;
}

export interface Budget {
  id: string;
  categoryId: string;
  month: MonthKey;
  limit: Minor;
  rollover: boolean;
}

export interface Contribution {
  id: string;
  date: ISODate;
  amount: Minor;
}
export interface Goal {
  id: string;
  name: string;
  icon: string;
  color: string;
  target: Minor;
  deadline?: ISODate;
  accountId?: string;
  contributions: Contribution[];
  completedAt?: number;
  createdAt: number;
}

export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly';
export interface Recurring {
  id: string;
  name: string;
  template: {
    type: TxType;
    amount: Minor;
    accountId: string;
    toAccountId?: string;
    categoryId: string;
    payee?: string;
    note?: string;
    tags?: string[];
  };
  frequency: Frequency;
  interval: number;
  nextDate: ISODate;
  endDate?: ISODate;
  /** when true, entries are created automatically once due; otherwise they show as bills to confirm */
  autoCreate: boolean;
  isBill: boolean;
  paused?: boolean;
}

export type RuleField = 'payee' | 'note';
export type RuleOperator = 'contains' | 'equals' | 'startsWith';
export interface Rule {
  id: string;
  field: RuleField;
  operator: RuleOperator;
  value: string;
  categoryId: string;
  tags?: string[];
}

export interface Debt {
  id: string;
  name: string;
  balance: Minor;
  /** annual percentage rate, e.g. 18 for 18% */
  apr: number;
  minPayment: Minor;
}

export interface Asset {
  id: string;
  name: string;
  kind: 'asset' | 'liability';
  value: Minor;
  updatedAt: ISODate;
}

export interface SplitBill {
  id: string;
  title: string;
  date: ISODate;
  total: Minor;
  paidBy: string; // 'me' or friend name
  shares: { person: string; amount: Minor; settled: boolean }[];
}

export interface Challenge {
  id: string;
  kind: 'no-spend-weekend' | '52-week' | 'round-up' | 'no-spend-days';
  startedAt: ISODate;
  /** for 52-week: weeks ticked */
  progress: number[];
  active: boolean;
}

export interface AppNotification {
  id: string;
  kind: 'budget' | 'bill' | 'goal' | 'insight' | 'system';
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
  href?: string;
}

export type ThemeMode = 'light' | 'dark' | 'system';
export type Accent = 'emerald' | 'ocean' | 'violet' | 'rose' | 'amber' | 'indigo';

export interface Settings {
  name: string;
  email?: string;
  currency: string;
  locale: string;
  monthStartDay: number;
  weekStartsOn: 0 | 1;
  privacyMode: boolean;
  theme: ThemeMode;
  accent: Accent;
  pinHash?: string;
  pinSalt?: string;
  onboarded: boolean;
  budgetMode: 'standard' | 'envelope';
  ai: {
    enabled: boolean;
    provider: 'gemini';
    model: string;
    shareNotes: boolean;
  };
  /** opt-in playful features */
  personality: boolean;
  /** latest exchange rates relative to base, user-maintained */
  fxRates: Record<string, number>;
}

export interface Receipt {
  id: string;
  dataUrl: string;
  createdAt: number;
}
