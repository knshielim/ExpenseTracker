import type { Debt } from '../types';

export type Strategy = 'snowball' | 'avalanche';

export interface PayoffMonth {
  month: number;
  totalBalance: number;
  balances: Record<string, number>;
  interest: number;
}

export interface PayoffPlan {
  strategy: Strategy;
  months: number;
  totalInterest: number;
  totalPaid: number;
  timeline: PayoffMonth[];
  payoffOrder: { id: string; month: number }[];
  /** true if the payments never clear the debt (payment below interest) */
  infinite: boolean;
}

/**
 * Simulates monthly payoff. Every debt gets its minimum; any extra (budget − minimums, plus freed-up minimums
 * of paid-off debts) goes to the focus debt: smallest balance (snowball) or highest APR (avalanche).
 */
export function payoffPlan(
  debts: Debt[],
  monthlyBudget: number,
  strategy: Strategy,
  maxMonths = 600,
): PayoffPlan {
  const bal: Record<string, number> = Object.fromEntries(debts.map((d) => [d.id, d.balance]));
  const timeline: PayoffMonth[] = [
    { month: 0, totalBalance: debts.reduce((a, d) => a + d.balance, 0), balances: { ...bal }, interest: 0 },
  ];
  const payoffOrder: { id: string; month: number }[] = [];
  let totalInterest = 0;
  let totalPaid = 0;
  let month = 0;
  const minTotal = debts.reduce((a, d) => a + d.minPayment, 0);
  const budget = Math.max(monthlyBudget, minTotal);
  while (Object.values(bal).some((b) => b > 0) && month < maxMonths) {
    month++;
    let interestThisMonth = 0;
    for (const d of debts) {
      if (bal[d.id] <= 0) continue;
      const i = Math.round((bal[d.id] * d.apr) / 100 / 12);
      bal[d.id] += i;
      interestThisMonth += i;
    }
    totalInterest += interestThisMonth;
    let pool = budget;
    // minimums first
    for (const d of debts) {
      if (bal[d.id] <= 0) continue;
      const pay = Math.min(d.minPayment, bal[d.id], pool);
      bal[d.id] -= pay;
      pool -= pay;
      totalPaid += pay;
    }
    // extra to focus debts in strategy order
    const order = debts
      .filter((d) => bal[d.id] > 0)
      .sort((a, b) =>
        strategy === 'snowball' ? bal[a.id] - bal[b.id] : b.apr - a.apr || bal[a.id] - bal[b.id],
      );
    for (const d of order) {
      if (pool <= 0) break;
      const pay = Math.min(pool, bal[d.id]);
      bal[d.id] -= pay;
      pool -= pay;
      totalPaid += pay;
    }
    for (const d of debts) {
      if (bal[d.id] <= 0 && !payoffOrder.some((p) => p.id === d.id)) payoffOrder.push({ id: d.id, month });
    }
    timeline.push({
      month,
      totalBalance: Object.values(bal).reduce((a, b) => a + Math.max(0, b), 0),
      balances: { ...bal },
      interest: interestThisMonth,
    });
  }
  return {
    strategy,
    months: month,
    totalInterest,
    totalPaid,
    timeline,
    payoffOrder,
    infinite: month >= maxMonths,
  };
}
