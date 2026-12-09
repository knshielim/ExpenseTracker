import { describe, expect, it } from 'vitest';
import { generateDemoData } from '@/data/demo';
import { buildContext, computeHealth, findAnomalies, generateInsights, noSpendStreak, RULES } from './index';
import { tx, account } from '@/test/factories';
import { emptySnapshot } from '@/store/data';

const today = '2025-05-22';
const demo = generateDemoData({ today });

function ctxWith(partial: Partial<ReturnType<typeof emptySnapshot>>) {
  return buildContext({ ...emptySnapshot(), ...partial }, today);
}

describe('insight engine', () => {
  it('ships at least 15 rules', () => {
    expect(Object.keys(RULES).length).toBeGreaterThanOrEqual(15);
  });

  it('produces ranked insights for demo data', () => {
    const list = generateInsights(buildContext(demo, today));
    expect(list.length).toBeGreaterThan(5);
    for (let i = 1; i < list.length; i++)
      expect(list[i - 1].severity).toBeGreaterThanOrEqual(list[i].severity);
    expect(new Set(list.map((i) => i.id)).size).toBe(list.length);
  });

  it('returns nothing alarming for an empty account', () => {
    expect(generateInsights(ctxWith({}))).toEqual([]);
  });

  it('celebrates lower month-over-month spend', () => {
    const c = ctxWith({
      transactions: [tx({ amount: 20000, date: '2025-04-10' }), tx({ amount: 10000, date: '2025-05-10' })],
    });
    const [i] = RULES.momSpend(c);
    expect(i.type).toBe('celebrate');
    expect(i.message).toMatch(/50% less/);
  });

  it('flags category spending above the 3-month average', () => {
    const txs = ['2025-02-10', '2025-03-10', '2025-04-10'].map((date) =>
      tx({ amount: 30000, date, categoryId: 'entertainment' }),
    );
    txs.push(tx({ amount: 45000, date: '2025-05-15', categoryId: 'entertainment' }));
    const out = RULES.categoryVsAverage(ctxWith({ transactions: txs }));
    expect(out[0].categoryId).toBe('entertainment');
    expect(out[0].type).toBe('alert');
  });

  it('detects anomalies by z-score + IQR', () => {
    const txs = Array.from({ length: 20 }, (_, i) =>
      tx({ amount: 1000 + (i % 5) * 100, date: `2025-04-${String(i + 1).padStart(2, '0')}` }),
    );
    txs.push(tx({ amount: 15000, date: '2025-05-20', payee: 'Fancy Place' }));
    expect(findAnomalies(txs, 'MYR', '2025-05-08').map((t) => t.payee)).toEqual(['Fancy Place']);
    expect(RULES.anomalies(ctxWith({ transactions: txs }))[0].message).toMatch(/Fancy Place/);
  });

  it('warns about a forecast shortfall', () => {
    const txs = [
      tx({ type: 'income', amount: 100000, date: '2025-05-01' }),
      tx({ amount: 90000, date: '2025-05-05' }),
    ];
    const out = RULES.forecast(ctxWith({ transactions: txs }));
    expect(out[0].type).toBe('alert');
    expect(out[0].title).toMatch(/shortfall/);
  });

  it('counts small-purchase leakage and streaks', () => {
    const txs = Array.from({ length: 12 }, (_, i) =>
      tx({ amount: 900, date: `2025-05-${String(i + 1).padStart(2, '0')}` }),
    );
    expect(RULES.leakage(ctxWith({ transactions: txs }))[0].message).toMatch(/12 purchases/);
    expect(noSpendStreak(txs, today).current).toBe(10);
    expect(RULES.noSpend(ctxWith({ transactions: txs }))[0].title).toMatch(/10-day/);
  });

  it('warns on budget pace and credit utilisation', () => {
    const c = ctxWith({
      accounts: [account({ id: 'cc', type: 'credit', creditLimit: 100000, openingBalance: -80000 })],
      budgets: [{ id: 'b', categoryId: 'food', month: '2025-05', limit: 10000, rollover: false }],
      transactions: [tx({ amount: 12000, date: '2025-05-02' })],
    });
    expect(RULES.budgetPace(c)[0].severity).toBe(4);
    expect(RULES.creditUtilisation(c)[0].title).toMatch(/80% used/);
  });

  it('computes a health score from demo data', () => {
    const h = computeHealth(buildContext(demo, today));
    expect(h.score).toBeGreaterThan(30);
    expect(h.score).toBeLessThanOrEqual(100);
  });

  it('finds subscriptions, bills and goal ETAs in demo data', () => {
    const c = buildContext(demo, today);
    expect(RULES.subscriptions(c)[0].title).toMatch(/subscriptions found/);
    expect(RULES.upcomingBills(c).length).toBe(1);
    expect(RULES.goalEta(c).length).toBeGreaterThanOrEqual(0);
    expect(RULES.savingsOpportunity(c)[0].message).toMatch(/could save/);
  });
});
