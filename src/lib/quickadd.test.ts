import { describe, expect, it } from 'vitest';
import { guessCategory, parseQuickAdd, type QuickAddContext } from './quickadd';
import { DEFAULT_CATEGORIES } from '@/data/categories';
import { account, tx } from '@/test/factories';

const ctx: QuickAddContext = {
  today: '2025-05-22', // Thursday
  base: 'MYR',
  accounts: [
    account({ id: 'cash', name: 'Cash', type: 'cash' }),
    account({ id: 'card', name: 'Rewards Card', type: 'credit' }),
  ],
  categories: DEFAULT_CATEGORIES,
  rules: [{ id: 'r', field: 'payee', operator: 'contains', value: 'ridenow', categoryId: 'transport' }],
  history: [tx({ payee: 'Kopi Corner', categoryId: 'food' })],
};

describe('quick add parser', () => {
  it('parses the canonical example', () => {
    const r = parseQuickAdd('12.50 coffee starbucks yesterday #treat', ctx);
    expect(r).toMatchObject({
      amount: 1250,
      type: 'expense',
      date: '2025-05-21',
      categoryId: 'food',
      tags: ['treat'],
      payee: 'Starbucks',
    });
  });
  it('detects income, accounts and weekdays', () => {
    const r = parseQuickAdd('+3850 salary', ctx);
    expect(r).toMatchObject({ type: 'income', amount: 385000, categoryId: 'salary' });
    const c = parseQuickAdd('RM8 nasi lemak with cash last monday', ctx);
    expect(c).toMatchObject({ amount: 800, accountId: 'cash', date: '2025-05-19', categoryId: 'food' });
    expect(parseQuickAdd('received 200 from freelance client', ctx).type).toBe('income');
  });
  it('uses rules, history and explicit dates', () => {
    expect(parseQuickAdd('15 ridenow to office', ctx).categoryId).toBe('transport');
    const k = parseQuickAdd('6 kopi corner 3 days ago', ctx);
    expect(k).toMatchObject({ payee: 'Kopi Corner', date: '2025-05-19', categoryId: 'food' });
    expect(parseQuickAdd('40 books 12/5', ctx)).toMatchObject({
      date: '2025-05-12',
      categoryId: 'education',
      amount: 4000,
    });
    expect(parseQuickAdd('99 shoes 3 may', ctx).date).toBe('2025-05-03');
    expect(parseQuickAdd('1,200 rent 2025-05-01', ctx)).toMatchObject({
      amount: 120000,
      categoryId: 'housing',
      date: '2025-05-01',
    });
  });
  it('handles currencies and missing amounts', () => {
    expect(parseQuickAdd('USD 9 icons', ctx)).toMatchObject({ currency: 'USD', amount: 900 });
    expect(parseQuickAdd('coffee', ctx).amount).toBeNull();
    expect(parseQuickAdd('2k laptop', ctx).amount).toBe(200000);
  });
  it('guesses categories by keyword', () => {
    expect(guessCategory('grab to klcc')).toBe('transport');
    expect(guessCategory('weird thing')).toBeNull();
    expect(guessCategory('refund from shop', 'income')).toBe('refunds');
  });
});
