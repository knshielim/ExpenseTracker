import { describe, expect, it } from 'vitest';
import { generateDemoData, rng } from './demo';
import { accountBalance, periodTotals } from '@/lib/finance/core';
import { periodOfMonth, shiftMonth } from '@/lib/dates';

describe('demo data', () => {
  const today = '2025-05-22';
  const d = generateDemoData({ today });

  it('is deterministic for a seed', () => {
    const r1 = rng(1);
    const r2 = rng(1);
    expect([r1(), r1()]).toEqual([r2(), r2()]);
    expect(generateDemoData({ today }).transactions.length).toBe(d.transactions.length);
  });

  it('only references known accounts and categories, never the future', () => {
    const accounts = new Set(d.accounts.map((a) => a.id));
    const cats = new Set([...d.categories.map((c) => c.id), 'transfer']);
    for (const t of d.transactions) {
      expect(accounts.has(t.accountId)).toBe(true);
      if (t.toAccountId) expect(accounts.has(t.toAccountId)).toBe(true);
      expect(cats.has(t.categoryId)).toBe(true);
      expect(t.date <= today).toBe(true);
      expect(Number.isInteger(t.amount)).toBe(true);
    }
  });

  it('covers ~6 months with a realistic positive savings rate', () => {
    expect(d.transactions.length).toBeGreaterThan(400);
    const last = periodTotals(d.transactions, periodOfMonth(shiftMonth('2025-05', -1)), 'MYR');
    expect(last.income).toBeGreaterThan(380000);
    expect(last.savingsRate!).toBeGreaterThan(0);
    for (const r of d.recurring) expect(r.nextDate >= today || !r.autoCreate).toBe(true);
  });

  it('keeps cash and e-wallet balances sensible', () => {
    for (const a of d.accounts.filter((x) => x.type !== 'credit')) {
      expect(accountBalance(a, d.transactions, 'MYR')).toBeGreaterThan(-50000);
    }
  });
});
