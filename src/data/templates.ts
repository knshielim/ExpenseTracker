import type { Account, Budget } from '@/lib/types';

export interface StarterTemplate {
  id: 'student' | 'professional' | 'freelancer';
  title: string;
  emoji: string;
  description: string;
  accounts: Omit<Account, 'id' | 'order' | 'archived' | 'currency'>[];
  budgets: Record<string, number>; // major units
}

export const TEMPLATES: StarterTemplate[] = [
  {
    id: 'student',
    title: 'Student',
    emoji: '🎓',
    description: 'Allowance or part-time pay, cash + e-wallet heavy, tight food budget.',
    accounts: [
      { name: 'Cash', type: 'cash', openingBalance: 0, color: '#F59E0B', icon: 'wallet' },
      { name: 'E-wallet', type: 'ewallet', openingBalance: 0, color: '#6366F1', icon: 'smartphone' },
      { name: 'Bank account', type: 'bank', openingBalance: 0, color: '#0EA5E9', icon: 'landmark' },
    ],
    budgets: { food: 500, transport: 120, education: 80, entertainment: 80, shopping: 100 },
  },
  {
    id: 'professional',
    title: 'First job',
    emoji: '💼',
    description: 'Monthly salary, rent, a credit card and your first savings goals.',
    accounts: [
      { name: 'Everyday bank', type: 'bank', openingBalance: 0, color: '#0EA5E9', icon: 'landmark' },
      { name: 'E-wallet', type: 'ewallet', openingBalance: 0, color: '#6366F1', icon: 'smartphone' },
      {
        name: 'Credit card',
        type: 'credit',
        openingBalance: 0,
        creditLimit: 500000,
        color: '#EC4899',
        icon: 'credit-card',
      },
      { name: 'Savings', type: 'savings', openingBalance: 0, color: '#10B981', icon: 'piggy-bank' },
    ],
    budgets: {
      housing: 800,
      food: 800,
      groceries: 300,
      transport: 350,
      shopping: 300,
      entertainment: 200,
      bills: 150,
    },
  },
  {
    id: 'freelancer',
    title: 'Freelancer',
    emoji: '🎨',
    description: 'Irregular income, business + personal spending, a healthy buffer.',
    accounts: [
      { name: 'Personal bank', type: 'bank', openingBalance: 0, color: '#0EA5E9', icon: 'landmark' },
      { name: 'Business account', type: 'bank', openingBalance: 0, color: '#8B5CF6', icon: 'briefcase' },
      { name: 'Tax & buffer', type: 'savings', openingBalance: 0, color: '#10B981', icon: 'shield' },
    ],
    budgets: { food: 700, transport: 250, subscriptions: 120, education: 150, bills: 200 },
  },
];

export function templateBudgets(t: StarterTemplate, month: string): Budget[] {
  return Object.entries(t.budgets).map(([categoryId, limit]) => ({
    id: `b_${month}_${categoryId}`,
    categoryId,
    month,
    limit: limit * 100,
    rollover: false,
  }));
}
