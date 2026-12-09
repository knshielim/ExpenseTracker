import { addDays, addMonths, addWeeks, addYears, format, parseISO } from 'date-fns';
import type { Frequency, ISODate, Recurring, Transaction } from '../types';
import { diffDays } from '../dates';
import { baseAmount } from './core';

export function advanceDate(date: ISODate, frequency: Frequency, interval = 1): ISODate {
  const d = parseISO(date);
  const n = Math.max(1, interval);
  const next =
    frequency === 'daily'
      ? addDays(d, n)
      : frequency === 'weekly'
        ? addWeeks(d, n)
        : frequency === 'monthly'
          ? addMonths(d, n)
          : addYears(d, n);
  return format(next, 'yyyy-MM-dd');
}

/** All occurrence dates of a recurring item in [from, to] */
export function occurrences(r: Recurring, from: ISODate, to: ISODate, limit = 500): ISODate[] {
  const out: ISODate[] = [];
  let d = r.nextDate;
  let guard = 0;
  while (d <= to && guard++ < limit) {
    if (r.endDate && d > r.endDate) break;
    if (d >= from) out.push(d);
    d = advanceDate(d, r.frequency, r.interval);
  }
  return out;
}

/** Monthly-equivalent cost of a recurring item (minor units) */
export function monthlyEquivalent(r: Pick<Recurring, 'frequency' | 'interval'> & { amount: number }): number {
  const per = { daily: 30.4375, weekly: 4.348, monthly: 1, yearly: 1 / 12 }[r.frequency];
  return Math.round((r.amount * per) / Math.max(1, r.interval));
}

export interface DetectedSubscription {
  payee: string;
  amount: number;
  frequency: Frequency;
  occurrences: number;
  lastDate: ISODate;
  nextDate: ISODate;
  yearlyCost: number;
  categoryId: string;
}

/**
 * Finds payees charged a similar amount at a regular cadence (weekly / monthly / yearly).
 * Amounts must be within 10% of the median and intervals consistent within a tolerance.
 */
export function detectSubscriptions(txs: Transaction[], base: string): DetectedSubscription[] {
  const groups = new Map<string, Transaction[]>();
  for (const t of txs) {
    if (t.type !== 'expense' || t.deletedAt || !t.payee) continue;
    const key = t.payee.trim().toLowerCase();
    const list = groups.get(key) ?? [];
    list.push(t);
    groups.set(key, list);
  }
  const out: DetectedSubscription[] = [];
  for (const list of groups.values()) {
    if (list.length < 3) continue;
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const amounts = sorted.map((t) => baseAmount(t, base)).sort((a, b) => a - b);
    const median = amounts[Math.floor(amounts.length / 2)];
    const similar = sorted.filter((t) => Math.abs(baseAmount(t, base) - median) <= median * 0.1);
    if (similar.length < 3) continue;
    const gaps: number[] = [];
    for (let i = 1; i < similar.length; i++) gaps.push(diffDays(similar[i - 1].date, similar[i].date));
    const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    let frequency: Frequency | null = null;
    let tol = 0;
    if (avg >= 6 && avg <= 8) [frequency, tol] = ['weekly', 2];
    else if (avg >= 26 && avg <= 35) [frequency, tol] = ['monthly', 5];
    else if (avg >= 350 && avg <= 380) [frequency, tol] = ['yearly', 15];
    if (!frequency) continue;
    if (!gaps.every((g) => Math.abs(g - avg) <= tol)) continue;
    const last = similar[similar.length - 1];
    const perYear = { weekly: 52, monthly: 12, yearly: 1, daily: 365 }[frequency];
    out.push({
      payee: last.payee!,
      amount: median,
      frequency,
      occurrences: similar.length,
      lastDate: last.date,
      nextDate: advanceDate(last.date, frequency),
      yearlyCost: median * perYear,
      categoryId: last.categoryId,
    });
  }
  return out.sort((a, b) => b.yearlyCost - a.yearlyCost);
}
