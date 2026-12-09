import type { Budget, Category, MonthKey, Transaction } from '../types';
import { dayOfPeriod, daysInPeriod, periodOfMonth, shiftMonth, todayISO, type Period } from '../dates';
import { categorySpend } from './core';

export type BudgetStatus = 'under' | 'on-track' | 'warning' | 'over';

export interface BudgetRow {
  budget: Budget;
  /** spent in this month for the category and its sub-categories */
  spent: number;
  /** unused amount carried in from previous months (rollover budgets only) */
  carry: number;
  /** limit + carry */
  available: number;
  remaining: number;
  /** spent / available × 100 */
  pct: number;
  /** expected % used if spending evenly through the month */
  pacePct: number;
  /** positive = days ahead of (i.e. spending faster than) an even pace */
  daysAhead: number;
  status: BudgetStatus;
}

function categoryIdsFor(categoryId: string, categories: Category[]): string[] {
  return [categoryId, ...categories.filter((c) => c.parentId === categoryId).map((c) => c.id)];
}

/**
 * Carry-over for a rollover budget: the unspent remainder of the previous months' budgets for the same
 * category, as long as the chain of rollover budgets is unbroken. Overspending reduces the carry (never below 0).
 */
export function rolloverCarry(
  budget: Budget,
  budgets: Budget[],
  txs: Transaction[],
  categories: Category[],
  base: string,
  startDay = 1,
  depth = 0,
): number {
  if (!budget.rollover || depth > 24) return 0;
  const prevMonth = shiftMonth(budget.month, -1);
  const prev = budgets.find((b) => b.categoryId === budget.categoryId && b.month === prevMonth);
  if (!prev) return 0;
  const prevCarry = prev.rollover
    ? rolloverCarry(prev, budgets, txs, categories, base, startDay, depth + 1)
    : 0;
  const spent = categorySpend(
    txs,
    periodOfMonth(prevMonth, startDay),
    base,
    categoryIdsFor(prev.categoryId, categories),
  );
  return Math.max(0, prev.limit + prevCarry - spent);
}

export function budgetRows(
  month: MonthKey,
  budgets: Budget[],
  txs: Transaction[],
  categories: Category[],
  base: string,
  startDay = 1,
  today = todayISO(),
): BudgetRow[] {
  const period: Period = periodOfMonth(month, startDay);
  const total = daysInPeriod(period);
  const elapsed = today < period.start ? 0 : today > period.end ? total : dayOfPeriod(period, today);
  const pacePct = (elapsed / total) * 100;
  return budgets
    .filter((b) => b.month === month)
    .map((budget) => {
      const spent = categorySpend(txs, period, base, categoryIdsFor(budget.categoryId, categories));
      const carry = rolloverCarry(budget, budgets, txs, categories, base, startDay);
      const available = budget.limit + carry;
      const pct = available > 0 ? (spent / available) * 100 : spent > 0 ? 100 : 0;
      // how many days of "even pace" budget have been used vs days elapsed
      const daily = available / total;
      const daysAhead = daily > 0 ? Math.round(spent / daily - elapsed) : 0;
      let status: BudgetStatus = 'under';
      if (pct >= 100) status = 'over';
      else if (pct >= 80 || (pct > pacePct + 10 && elapsed < total)) status = 'warning';
      else if (pct >= pacePct - 10) status = 'on-track';
      return {
        budget,
        spent,
        carry,
        available,
        remaining: available - spent,
        pct,
        pacePct,
        daysAhead,
        status,
      };
    })
    .sort((a, b) => b.pct - a.pct);
}

export function paceMessage(row: BudgetRow): string {
  if (row.status === 'over') return `Over by ${Math.round(row.pct - 100)}%`;
  if (row.daysAhead > 1) return `${row.daysAhead} days ahead of pace`;
  if (row.daysAhead < -1) return `${Math.abs(row.daysAhead)} days of room to spare`;
  return 'Right on pace';
}

/** Budgets whose spend stayed under `threshold`% for each of the last `months` months */
export function underusedBudgets(
  month: MonthKey,
  budgets: Budget[],
  txs: Transaction[],
  categories: Category[],
  base: string,
  startDay = 1,
  months = 3,
  threshold = 60,
): { categoryId: string; avgUsedPct: number; avgSpent: number; limit: number }[] {
  const out: { categoryId: string; avgUsedPct: number; avgSpent: number; limit: number }[] = [];
  const cats = new Set(budgets.filter((b) => b.month === month).map((b) => b.categoryId));
  for (const categoryId of cats) {
    const pcts: number[] = [];
    const spends: number[] = [];
    let limit = 0;
    for (let i = 1; i <= months; i++) {
      const m = shiftMonth(month, -i);
      const b = budgets.find((x) => x.month === m && x.categoryId === categoryId);
      if (!b || b.limit <= 0) break;
      const spent = categorySpend(
        txs,
        periodOfMonth(m, startDay),
        base,
        categoryIdsFor(categoryId, categories),
      );
      pcts.push((spent / b.limit) * 100);
      spends.push(spent);
      limit = b.limit;
    }
    if (pcts.length === months && pcts.every((p) => p < threshold)) {
      out.push({
        categoryId,
        avgUsedPct: pcts.reduce((a, b) => a + b, 0) / months,
        avgSpent: Math.round(spends.reduce((a, b) => a + b, 0) / months),
        limit,
      });
    }
  }
  return out;
}
