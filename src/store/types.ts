import type {
  Account,
  AppNotification,
  Asset,
  Budget,
  Category,
  Challenge,
  Debt,
  Goal,
  Recurring,
  Rule,
  Settings,
  SplitBill,
  Transaction,
} from '@/lib/types';

export interface DataSnapshot {
  settings: Settings;
  accounts: Account[];
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  goals: Goal[];
  recurring: Recurring[];
  rules: Rule[];
  debts: Debt[];
  assets: Asset[];
  splitBills: SplitBill[];
  challenges: Challenge[];
  notifications: AppNotification[];
}
