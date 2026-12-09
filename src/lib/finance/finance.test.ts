import { describe, expect, it } from 'vitest';
import { account, tx } from '@/test/factories';
import { DEFAULT_CATEGORIES } from '@/data/categories';
import type { Budget, Debt, Goal, Recurring } from '../types';
import {
  accountBalance,
  baseAmount,
  categoryAverages,
  categoryBreakdown,
  dailySeries,
  monthlySeries,
  periodTotals,
  topPayees,
  totalBalance,
  toBase,
} from './core';
import { budgetRows, paceMessage, rolloverCarry, underusedBudgets } from './budgets';
import { goalProgress, neededPer } from './goals';
import { forecastPeriod } from './forecast';
import { payoffPlan } from './debts';
import { healthScore } from './health';
import { advanceDate, detectSubscriptions, monthlyEquivalent, occurrences } from './recurring';
import { applyRules } from './rules';
import { periodOfMonth } from '../dates';

const may = periodOfMonth('2025-05');
const cats = DEFAULT_CATEGORIES;

describe('core aggregations', () => {
  it('converts foreign currency with the stored rate', () => {
    expect(baseAmount(tx({ amount: 1000, currency: 'USD', fxRate: 4.5 }), 'MYR')).toBe(4500);
    expect(baseAmount(tx({ amount: 1000 }), 'MYR')).toBe(1000);
    expect(toBase(1000, 'USD', { currency: 'MYR', fxRates: { USD: 4 } })).toBe(4000);
  });

  it('computes account balances with transfers and ignores trashed items', () => {
    const a = account({ openingBalance: 10000 });
    const b = account({ id: 'a2', openingBalance: 0 });
    const txs = [
      tx({ type: 'income', amount: 5000 }),
      tx({ amount: 2000 }),
      tx({ type: 'transfer', amount: 3000, toAccountId: 'a2' }),
      tx({ amount: 99999, deletedAt: 1 }),
    ];
    expect(accountBalance(a, txs, 'MYR')).toBe(10000);
    expect(accountBalance(b, txs, 'MYR')).toBe(3000);
    expect(accountBalance(a, txs, 'MYR', '2025-01-01')).toBe(10000);
    expect(totalBalance([a, b], txs, { currency: 'MYR', fxRates: {} })).toBe(13000);
  });

  it('totals periods and savings rate', () => {
    const txs = [
      tx({ type: 'income', amount: 10000, date: '2025-05-01' }),
      tx({ amount: 2500, date: '2025-05-03' }),
      tx({ amount: 999, date: '2025-04-30' }),
      tx({ type: 'transfer', amount: 5000, toAccountId: 'a2' }),
    ];
    const t = periodTotals(txs, may, 'MYR');
    expect(t).toMatchObject({ income: 10000, expense: 2500, net: 7500, count: 2 });
    expect(t.savingsRate).toBe(75);
    expect(periodTotals([], may, 'MYR').savingsRate).toBeNull();
  });

  it('breaks down categories including split transactions', () => {
    const txs = [
      tx({ amount: 3000, categoryId: 'food' }),
      tx({ amount: 1000, categoryId: 'transport' }),
      tx({
        amount: 4000,
        categoryId: 'shopping',
        splits: [
          { categoryId: 'groceries', amount: 2500 },
          { categoryId: 'food', amount: 1500 },
        ],
      }),
    ];
    const b = categoryBreakdown(txs, may, 'MYR');
    expect(b[0]).toMatchObject({ categoryId: 'food', amount: 4500, count: 2 });
    expect(b.find((x) => x.categoryId === 'shopping')).toBeUndefined();
    expect(b.reduce((a, x) => a + x.share, 0)).toBeCloseTo(100);
  });

  it('builds daily and monthly series', () => {
    const txs = [
      tx({ amount: 100, date: '2025-05-01' }),
      tx({ amount: 200, date: '2025-05-03' }),
      tx({ type: 'income', amount: 50, date: '2025-05-03' }),
    ];
    const d = dailySeries(txs, may, 'MYR');
    expect(d).toHaveLength(31);
    expect(d[2]).toMatchObject({ expense: 200, income: 50, cumulative: 300 });
    const m = monthlySeries(txs, '2025-05', 3, 'MYR');
    expect(m.map((x) => x.month)).toEqual(['2025-03', '2025-04', '2025-05']);
    expect(m[2].expense).toBe(300);
  });

  it('averages categories over previous months and ranks payees', () => {
    const txs = [
      tx({ amount: 1000, date: '2025-04-05', payee: 'Kopi Corner' }),
      tx({ amount: 3000, date: '2025-03-05', payee: 'kopi corner ' }),
      tx({ amount: 500, date: '2025-05-05', payee: 'Mamak' }),
    ];
    expect(categoryAverages(txs, '2025-05', 3, 'MYR').get('food')).toBe(2000);
    expect(topPayees(txs, { start: '2025-03-01', end: '2025-05-31' }, 'MYR')[0]).toMatchObject({
      amount: 4000,
      count: 2,
    });
  });
});

describe('budgets', () => {
  const budgets: Budget[] = [
    { id: 'b1', categoryId: 'food', month: '2025-04', limit: 10000, rollover: true },
    { id: 'b2', categoryId: 'food', month: '2025-05', limit: 10000, rollover: true },
    { id: 'b3', categoryId: 'transport', month: '2025-05', limit: 5000, rollover: false },
  ];
  it('carries unused budget forward', () => {
    const txs = [tx({ amount: 6000, date: '2025-04-10' })];
    expect(rolloverCarry(budgets[1], budgets, txs, cats, 'MYR')).toBe(4000);
    expect(rolloverCarry(budgets[2], budgets, txs, cats, 'MYR')).toBe(0);
    const over = [tx({ amount: 16000, date: '2025-04-10' })];
    expect(rolloverCarry(budgets[1], budgets, over, cats, 'MYR')).toBe(0);
  });
  it('computes pace and status', () => {
    const txs = [
      tx({ amount: 6000, date: '2025-04-10' }),
      tx({ amount: 7000, date: '2025-05-05' }),
      tx({ amount: 5500, categoryId: 'transport', date: '2025-05-02' }),
    ];
    const rows = budgetRows('2025-05', budgets, txs, cats, 'MYR', 1, '2025-05-10');
    const food = rows.find((r) => r.budget.categoryId === 'food')!;
    expect(food.available).toBe(14000);
    expect(food.pct).toBe(50);
    const transport = rows.find((r) => r.budget.categoryId === 'transport')!;
    expect(transport.status).toBe('over');
    expect(paceMessage(transport)).toMatch(/Over by 10%/);
    expect(paceMessage({ ...food, status: 'on-track', daysAhead: 5 })).toMatch(/5 days ahead/);
    expect(paceMessage({ ...food, status: 'under', daysAhead: -4 })).toMatch(/4 days of room/);
    expect(paceMessage({ ...food, status: 'under', daysAhead: 0 })).toBe('Right on pace');
  });
  it('flags consistently under-used budgets', () => {
    const b: Budget[] = ['2025-02', '2025-03', '2025-04', '2025-05'].map((m, i) => ({
      id: `x${i}`,
      categoryId: 'entertainment',
      month: m,
      limit: 20000,
      rollover: false,
    }));
    const txs = [
      tx({ categoryId: 'entertainment', amount: 2000, date: '2025-02-10' }),
      tx({ categoryId: 'entertainment', amount: 2000, date: '2025-03-10' }),
      tx({ categoryId: 'entertainment', amount: 2000, date: '2025-04-10' }),
    ];
    const u = underusedBudgets('2025-05', b, txs, cats, 'MYR');
    expect(u).toHaveLength(1);
    expect(u[0].avgUsedPct).toBeCloseTo(10);
  });
});

describe('goals', () => {
  const g: Goal = {
    id: 'g',
    name: 'Laptop',
    icon: 'laptop',
    color: '#000',
    target: 400000,
    deadline: '2025-12-31',
    createdAt: 0,
    contributions: [
      { id: '1', date: '2025-03-01', amount: 50000 },
      { id: '2', date: '2025-04-01', amount: 50000 },
      { id: '3', date: '2025-05-01', amount: 50000 },
    ],
  };
  it('projects completion and needed contributions', () => {
    const p = goalProgress(g, '2025-05-22');
    expect(p.saved).toBe(150000);
    expect(p.pct).toBeCloseTo(37.5);
    expect(p.projectedDate).not.toBeNull();
    expect(p.perWeekNeeded).toBeGreaterThan(0);
    expect(typeof p.onTrack).toBe('boolean');
  });
  it('handles finished and empty goals', () => {
    expect(goalProgress({ ...g, target: 1000 }, '2025-05-22')).toMatchObject({
      remaining: 0,
      pct: 100,
      projectedDate: '2025-05-22',
      onTrack: true,
    });
    expect(goalProgress({ ...g, contributions: [], deadline: undefined }).projectedDate).toBeNull();
    expect(neededPer(70000, '2025-06-01', 'week', '2025-05-25')).toBe(70000);
  });
});

describe('recurring + subscriptions', () => {
  it('advances dates by frequency', () => {
    expect(advanceDate('2025-01-31', 'monthly')).toBe('2025-02-28');
    expect(advanceDate('2025-01-01', 'weekly', 2)).toBe('2025-01-15');
    expect(advanceDate('2024-02-29', 'yearly')).toBe('2025-02-28');
    expect(advanceDate('2025-01-01', 'daily', 3)).toBe('2025-01-04');
  });
  it('lists occurrences within a window', () => {
    const r: Recurring = {
      id: 'r',
      name: 'Rent',
      template: { type: 'expense', amount: 80000, accountId: 'a1', categoryId: 'housing' },
      frequency: 'monthly',
      interval: 1,
      nextDate: '2025-05-01',
      autoCreate: true,
      isBill: true,
    };
    expect(occurrences(r, '2025-05-01', '2025-08-15')).toEqual([
      '2025-05-01',
      '2025-06-01',
      '2025-07-01',
      '2025-08-01',
    ]);
    expect(occurrences({ ...r, endDate: '2025-06-15' }, '2025-05-01', '2025-08-15')).toHaveLength(2);
    expect(monthlyEquivalent({ frequency: 'weekly', interval: 1, amount: 1000 })).toBe(4348);
    expect(monthlyEquivalent({ frequency: 'yearly', interval: 1, amount: 12000 })).toBe(1000);
  });
  it('detects monthly subscriptions', () => {
    const txs = ['2025-01-05', '2025-02-05', '2025-03-05', '2025-04-05'].map((date) =>
      tx({ date, payee: 'StreamFlix', amount: 1790, categoryId: 'subscriptions' }),
    );
    txs.push(
      tx({ payee: 'Random', date: '2025-01-01' }),
      tx({ payee: 'Random', date: '2025-01-03' }),
      tx({ payee: 'Random', date: '2025-03-20' }),
    );
    const subs = detectSubscriptions(txs, 'MYR');
    expect(subs).toHaveLength(1);
    expect(subs[0]).toMatchObject({
      payee: 'StreamFlix',
      frequency: 'monthly',
      yearlyCost: 1790 * 12,
      nextDate: '2025-05-05',
    });
  });
  it('applies the first matching rule', () => {
    const rules = [
      {
        id: '1',
        field: 'payee' as const,
        operator: 'contains' as const,
        value: 'grab',
        categoryId: 'transport',
      },
      {
        id: '2',
        field: 'note' as const,
        operator: 'startsWith' as const,
        value: 'gift',
        categoryId: 'gifts',
      },
      {
        id: '3',
        field: 'payee' as const,
        operator: 'equals' as const,
        value: 'tesco',
        categoryId: 'groceries',
      },
    ];
    expect(applyRules(rules, { payee: 'GrabCar ride' })?.categoryId).toBe('transport');
    expect(applyRules(rules, { note: 'Gift for mum' })?.categoryId).toBe('gifts');
    expect(applyRules(rules, { payee: 'Tesco' })?.categoryId).toBe('groceries');
    expect(applyRules(rules, { payee: 'Tesco Extra' })).toBeNull();
  });
});

describe('forecast', () => {
  it('projects month-end spend and safe-to-spend', () => {
    const r: Recurring = {
      id: 'r',
      name: 'Phone',
      template: { type: 'expense', amount: 5000, accountId: 'a1', categoryId: 'bills' },
      frequency: 'monthly',
      interval: 1,
      nextDate: '2025-05-25',
      autoCreate: true,
      isBill: true,
    };
    const txs = [
      tx({ type: 'income', amount: 300000, date: '2025-05-01' }),
      tx({ amount: 10000, date: '2025-05-05' }),
      tx({ amount: 1000, date: '2025-05-10' }),
    ];
    const f = forecastPeriod(txs, [r], may, 'MYR', '2025-05-10');
    expect(f.spentSoFar).toBe(11000);
    expect(f.daysLeft).toBe(21);
    expect(f.upcomingRecurring).toBe(5000);
    expect(f.projectedSpend).toBe(Math.round(11000 + 1100 * 21 + 5000));
    expect(f.safeToSpendPerDay).toBeGreaterThan(0);
    expect(f.safeToSpendToday).toBe(f.safeToSpendPerDay - 1000);
  });
});

describe('debts', () => {
  const debts: Debt[] = [
    { id: 'card', name: 'Card', balance: 300000, apr: 18, minPayment: 15000 },
    { id: 'ptptn', name: 'Study loan', balance: 1000000, apr: 1, minPayment: 20000 },
    { id: 'bnpl', name: 'BNPL', balance: 60000, apr: 0, minPayment: 10000 },
  ];
  it('avalanche pays less interest than snowball', () => {
    const a = payoffPlan(debts, 80000, 'avalanche');
    const s = payoffPlan(debts, 80000, 'snowball');
    expect(a.infinite).toBe(false);
    expect(a.totalInterest).toBeLessThanOrEqual(s.totalInterest);
    expect(s.payoffOrder[0].id).toBe('bnpl');
    expect(a.timeline.at(-1)!.totalBalance).toBe(0);
  });
  it('detects plans that never finish', () => {
    const p = payoffPlan(
      [{ id: 'x', name: 'x', balance: 1000000, apr: 50, minPayment: 100 }],
      100,
      'avalanche',
      120,
    );
    expect(p.infinite).toBe(true);
  });
});

describe('health score', () => {
  it('scores components and grades', () => {
    const h = healthScore({ savingsRate: 25, budgetAdherence: 1, emergencyMonths: 6, debtRatio: 0 });
    expect(h.score).toBe(100);
    expect(h.grade).toBe('Thriving');
    const low = healthScore({
      savingsRate: null,
      budgetAdherence: null,
      emergencyMonths: 0.5,
      debtRatio: 0.5,
    });
    expect(low.score).toBeLessThan(40);
    expect(low.grade).toBe('Needs care');
    expect(low.components).toHaveLength(4);
  });
});
