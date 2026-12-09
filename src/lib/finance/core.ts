import type { Account, ISODate, MonthKey, Settings, Transaction } from '../types';
import { eachDay, inPeriod, monthKeyOf, periodOfMonth, shiftMonth, type Period } from '../dates';
import { mulRate } from '../money';

/** Amount of a transaction converted to the base currency (minor units). */
export function baseAmount(tx: Pick<Transaction, 'amount' | 'currency' | 'fxRate'>, base: string): number {
  if (tx.currency === base || !tx.fxRate) return tx.amount;
  return mulRate(tx.amount, tx.fxRate);
}

export const isActive = (t: Transaction) => !t.deletedAt;

export function activeTxs(txs: Transaction[]): Transaction[] {
  return txs.filter(isActive);
}

export function txsInPeriod(txs: Transaction[], p: Period): Transaction[] {
  return txs.filter((t) => !t.deletedAt && inPeriod(t.date, p));
}

/** Category allocations of a transaction in base currency (handles splits). */
export function categoryParts(tx: Transaction, base: string): { categoryId: string; amount: number }[] {
  if (tx.splits && tx.splits.length > 0) {
    return tx.splits.map((s) => ({
      categoryId: s.categoryId,
      amount: baseAmount({ ...tx, amount: s.amount }, base),
    }));
  }
  return [{ categoryId: tx.categoryId, amount: baseAmount(tx, base) }];
}

/** Signed effect of a transaction on one account, in the account's own currency. */
export function accountDelta(
  tx: Transaction,
  accountId: string,
  base: string,
  accountCurrency = base,
): number {
  const amt = tx.currency === accountCurrency ? tx.amount : baseAmount(tx, base);
  if (tx.type === 'transfer') {
    if (tx.accountId === accountId) return -amt;
    if (tx.toAccountId === accountId) return amt;
    return 0;
  }
  if (tx.accountId !== accountId) return 0;
  return tx.type === 'income' ? amt : -amt;
}

export function accountBalance(account: Account, txs: Transaction[], base: string, asOf?: ISODate): number {
  let bal = account.openingBalance;
  for (const t of txs) {
    if (t.deletedAt) continue;
    if (asOf && t.date > asOf) continue;
    if (t.accountId === account.id || t.toAccountId === account.id) {
      bal += accountDelta(t, account.id, base, account.currency);
    }
  }
  return bal;
}

/** Convert an amount in `currency` to base using the user's manual rates */
export function toBase(
  amount: number,
  currency: string,
  settings: Pick<Settings, 'currency' | 'fxRates'>,
): number {
  if (currency === settings.currency) return amount;
  const rate = settings.fxRates[currency];
  return rate ? mulRate(amount, rate) : amount;
}

export function totalBalance(
  accounts: Account[],
  txs: Transaction[],
  settings: Pick<Settings, 'currency' | 'fxRates'>,
  asOf?: ISODate,
): number {
  return accounts
    .filter((a) => !a.archived)
    .reduce(
      (sum, a) => sum + toBase(accountBalance(a, txs, settings.currency, asOf), a.currency, settings),
      0,
    );
}

export interface Totals {
  income: number;
  expense: number;
  net: number;
  /** 0–100, null when no income */
  savingsRate: number | null;
  count: number;
}

export function periodTotals(txs: Transaction[], p: Period, base: string): Totals {
  let income = 0;
  let expense = 0;
  let count = 0;
  for (const t of txs) {
    if (t.deletedAt || !inPeriod(t.date, p) || t.type === 'transfer') continue;
    count++;
    if (t.type === 'income') income += baseAmount(t, base);
    else expense += baseAmount(t, base);
  }
  const net = income - expense;
  return { income, expense, net, savingsRate: income > 0 ? (net / income) * 100 : null, count };
}

export interface CategoryTotal {
  categoryId: string;
  amount: number;
  count: number;
  share: number; // 0–100
}

export function categoryBreakdown(
  txs: Transaction[],
  p: Period,
  base: string,
  type: 'expense' | 'income' = 'expense',
): CategoryTotal[] {
  const map = new Map<string, { amount: number; count: number }>();
  let total = 0;
  for (const t of txs) {
    if (t.deletedAt || t.type !== type || !inPeriod(t.date, p)) continue;
    for (const part of categoryParts(t, base)) {
      const cur = map.get(part.categoryId) ?? { amount: 0, count: 0 };
      cur.amount += part.amount;
      cur.count += 1;
      map.set(part.categoryId, cur);
      total += part.amount;
    }
  }
  return [...map.entries()]
    .map(([categoryId, v]) => ({ categoryId, ...v, share: total ? (v.amount / total) * 100 : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

export function categorySpend(txs: Transaction[], p: Period, base: string, categoryIds: string[]): number {
  const ids = new Set(categoryIds);
  let total = 0;
  for (const t of txs) {
    if (t.deletedAt || t.type !== 'expense' || !inPeriod(t.date, p)) continue;
    for (const part of categoryParts(t, base)) if (ids.has(part.categoryId)) total += part.amount;
  }
  return total;
}

export interface DayPoint {
  date: ISODate;
  expense: number;
  income: number;
  cumulative: number;
}

export function dailySeries(txs: Transaction[], p: Period, base: string): DayPoint[] {
  const byDay = new Map<string, { expense: number; income: number }>();
  for (const t of txs) {
    if (t.deletedAt || t.type === 'transfer' || !inPeriod(t.date, p)) continue;
    const cur = byDay.get(t.date) ?? { expense: 0, income: 0 };
    if (t.type === 'expense') cur.expense += baseAmount(t, base);
    else cur.income += baseAmount(t, base);
    byDay.set(t.date, cur);
  }
  let cumulative = 0;
  return eachDay(p).map((date) => {
    const v = byDay.get(date) ?? { expense: 0, income: 0 };
    cumulative += v.expense;
    return { date, ...v, cumulative };
  });
}

export interface MonthPoint extends Totals {
  month: MonthKey;
}

export function monthlySeries(
  txs: Transaction[],
  endMonth: MonthKey,
  months: number,
  base: string,
  startDay = 1,
): MonthPoint[] {
  const out: MonthPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const month = shiftMonth(endMonth, -i);
    out.push({ month, ...periodTotals(txs, periodOfMonth(month, startDay), base) });
  }
  return out;
}

/** Average monthly spend per category over the `n` months before `month` (excluding it). */
export function categoryAverages(
  txs: Transaction[],
  month: MonthKey,
  n: number,
  base: string,
  startDay = 1,
): Map<string, number> {
  const totals = new Map<string, number>();
  let monthsWithData = 0;
  for (let i = 1; i <= n; i++) {
    const p = periodOfMonth(shiftMonth(month, -i), startDay);
    const breakdown = categoryBreakdown(txs, p, base);
    if (breakdown.length) monthsWithData++;
    for (const c of breakdown) totals.set(c.categoryId, (totals.get(c.categoryId) ?? 0) + c.amount);
  }
  const avg = new Map<string, number>();
  if (!monthsWithData) return avg;
  for (const [k, v] of totals) avg.set(k, Math.round(v / monthsWithData));
  return avg;
}

/** Months (keys) that contain at least one transaction */
export function monthsWithData(txs: Transaction[], startDay = 1): MonthKey[] {
  const set = new Set<string>();
  for (const t of txs) if (!t.deletedAt) set.add(monthKeyOf(t.date, startDay));
  return [...set].sort();
}

export interface PayeeTotal {
  payee: string;
  amount: number;
  count: number;
  categoryId: string;
}

export function topPayees(txs: Transaction[], p: Period, base: string, limit = 5): PayeeTotal[] {
  const map = new Map<string, PayeeTotal>();
  for (const t of txs) {
    if (t.deletedAt || t.type !== 'expense' || !inPeriod(t.date, p) || !t.payee) continue;
    const key = t.payee.trim().toLowerCase();
    const cur = map.get(key) ?? { payee: t.payee.trim(), amount: 0, count: 0, categoryId: t.categoryId };
    cur.amount += baseAmount(t, base);
    cur.count += 1;
    map.set(key, cur);
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount).slice(0, limit);
}
