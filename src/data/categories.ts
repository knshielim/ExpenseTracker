import type { Category } from '@/lib/types';

const exp = (id: string, name: string, icon: string, color: string, order: number): Category => ({
  id,
  name,
  type: 'expense',
  icon,
  color,
  order,
});
const inc = (id: string, name: string, icon: string, color: string, order: number): Category => ({
  id,
  name,
  type: 'income',
  icon,
  color,
  order,
});

export const DEFAULT_CATEGORIES: Category[] = [
  exp('housing', 'Housing', 'home', '#6366F1', 0),
  exp('food', 'Food & Dining', 'utensils', '#F97316', 1),
  exp('groceries', 'Groceries', 'shopping-basket', '#84CC16', 2),
  exp('transport', 'Transportation', 'car', '#0EA5E9', 3),
  exp('shopping', 'Shopping', 'shopping-bag', '#EC4899', 4),
  exp('entertainment', 'Entertainment', 'clapperboard', '#8B5CF6', 5),
  exp('bills', 'Bills & Utilities', 'zap', '#EAB308', 6),
  exp('subscriptions', 'Subscriptions', 'repeat', '#14B8A6', 7),
  exp('health', 'Health', 'heart-pulse', '#EF4444', 8),
  exp('education', 'Education', 'graduation-cap', '#3B82F6', 9),
  exp('personal', 'Personal Care', 'sparkles', '#D946EF', 10),
  exp('travel', 'Travel', 'plane', '#06B6D4', 11),
  exp('gifts', 'Gifts & Giving', 'gift', '#F43F5E', 12),
  exp('fees', 'Fees & Charges', 'receipt', '#64748B', 13),
  exp('other', 'Other', 'circle-dot', '#94A3B8', 14),
  inc('salary', 'Salary', 'briefcase', '#10B981', 0),
  inc('allowance', 'Allowance', 'hand-coins', '#22C55E', 1),
  inc('parttime', 'Part-time', 'clock', '#14B8A6', 2),
  inc('freelance', 'Freelance', 'laptop', '#0EA5E9', 3),
  inc('interest', 'Interest & Returns', 'piggy-bank', '#A855F7', 4),
  inc('refunds', 'Refunds', 'rotate-ccw', '#F59E0B', 5),
  inc('other-income', 'Other income', 'plus-circle', '#64748B', 6),
];

export const TRANSFER_CATEGORY_ID = 'transfer';
export const UNCATEGORISED_ID = 'other';
