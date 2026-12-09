import type { Recurring, Transaction } from '../types';
import { addDaysISO, dayOfPeriod, daysInPeriod, todayISO, type Period } from '../dates';
import { baseAmount } from './core';
import { occurrences } from './recurring';

export interface MonthForecast {
  spentSoFar: number;
  incomeSoFar: number;
  /** recurring expenses still due this period */
  upcomingRecurring: number;
  upcomingIncome: number;
  /** average non-recurring daily spend so far */
  dailyDiscretionary: number;
  projectedSpend: number;
  projectedIncome: number;
  projectedNet: number;
  daysLeft: number;
  /** what can be spent per remaining day while keeping `savingsTarget` of income */
  safeToSpendPerDay: number;
  safeToSpendToday: number;
}

/**
 * End-of-period forecast: actual so far + (discretionary daily average × remaining days) + recurring still due.
 * Safe-to-spend keeps a savings buffer (default 10% of income) and spreads the rest over the remaining days.
 */
export function forecastPeriod(
  txs: Transaction[],
  recurring: Recurring[],
  p: Period,
  base: string,
  today = todayISO(),
  savingsTargetPct = 10,
): MonthForecast {
  const total = daysInPeriod(p);
  const elapsed = Math.max(1, dayOfPeriod(p, today));
  const daysLeft = Math.max(0, total - elapsed);
  let spentSoFar = 0;
  let incomeSoFar = 0;
  let recurringSpent = 0;
  let spentToday = 0;
  for (const t of txs) {
    if (t.deletedAt || t.type === 'transfer' || t.date < p.start || t.date > p.end || t.date > today)
      continue;
    const amt = baseAmount(t, base);
    if (t.type === 'expense') {
      spentSoFar += amt;
      if (t.recurringId) recurringSpent += amt;
      if (t.date === today) spentToday += amt;
    } else incomeSoFar += amt;
  }
  let upcomingRecurring = 0;
  let upcomingIncome = 0;
  const tomorrow = addDaysISO(today, 1);
  for (const r of recurring) {
    if (r.paused || r.template.type === 'transfer') continue;
    const n = occurrences(r, tomorrow > p.start ? tomorrow : p.start, p.end).length;
    if (r.template.type === 'expense') upcomingRecurring += n * r.template.amount;
    else upcomingIncome += n * r.template.amount;
  }
  const dailyDiscretionary = (spentSoFar - recurringSpent) / elapsed;
  const projectedSpend = Math.round(spentSoFar + dailyDiscretionary * daysLeft + upcomingRecurring);
  const projectedIncome = incomeSoFar + upcomingIncome;
  const keep = Math.round((projectedIncome * savingsTargetPct) / 100);
  const pool = projectedIncome - keep - (spentSoFar - spentToday) - upcomingRecurring;
  const safeToSpendPerDay = Math.max(0, Math.floor(pool / (daysLeft + 1)));
  return {
    spentSoFar,
    incomeSoFar,
    upcomingRecurring,
    upcomingIncome,
    dailyDiscretionary: Math.round(dailyDiscretionary),
    projectedSpend,
    projectedIncome,
    projectedNet: projectedIncome - projectedSpend,
    daysLeft,
    safeToSpendPerDay,
    safeToSpendToday: Math.max(0, safeToSpendPerDay - spentToday),
  };
}
