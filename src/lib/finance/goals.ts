import { addDays, format, parseISO } from 'date-fns';
import type { Goal, ISODate } from '../types';
import { diffDays, todayISO } from '../dates';

export interface GoalProgress {
  saved: number;
  remaining: number;
  pct: number;
  /** average saved per day over the recent window */
  dailyRate: number;
  projectedDate: ISODate | null;
  /** days early (+) or late (−) vs the deadline */
  daysVsDeadline: number | null;
  perWeekNeeded: number | null;
  perMonthNeeded: number | null;
  onTrack: boolean | null;
}

export function goalSaved(g: Goal): number {
  return g.contributions.reduce((a, c) => a + c.amount, 0);
}

/** Contribution rate based on the last `windowDays` days (or since the first contribution, if shorter). */
export function contributionRate(g: Goal, today = todayISO(), windowDays = 90): number {
  if (!g.contributions.length) return 0;
  const first = g.contributions.reduce((m, c) => (c.date < m ? c.date : m), g.contributions[0].date);
  const span = Math.max(14, Math.min(windowDays, diffDays(first, today) + 1));
  const from = format(addDays(parseISO(today), -span + 1), 'yyyy-MM-dd');
  const recent = g.contributions
    .filter((c) => c.date >= from && c.date <= today)
    .reduce((a, c) => a + c.amount, 0);
  return recent / span;
}

export function goalProgress(g: Goal, today = todayISO()): GoalProgress {
  const saved = goalSaved(g);
  const remaining = Math.max(0, g.target - saved);
  const pct = g.target > 0 ? Math.min(100, (saved / g.target) * 100) : 0;
  const dailyRate = contributionRate(g, today);
  let projectedDate: ISODate | null = null;
  if (remaining === 0) projectedDate = today;
  else if (dailyRate > 0) {
    const days = Math.ceil(remaining / dailyRate);
    if (days < 365 * 50) projectedDate = format(addDays(parseISO(today), days), 'yyyy-MM-dd');
  }
  let perWeekNeeded: number | null = null;
  let perMonthNeeded: number | null = null;
  let daysVsDeadline: number | null = null;
  let onTrack: boolean | null = null;
  if (g.deadline) {
    const daysLeft = Math.max(1, diffDays(today, g.deadline));
    perWeekNeeded = Math.ceil((remaining / daysLeft) * 7);
    perMonthNeeded = Math.ceil((remaining / daysLeft) * 30.4375);
    if (projectedDate) {
      daysVsDeadline = diffDays(projectedDate, g.deadline);
      onTrack = daysVsDeadline >= 0;
    } else onTrack = remaining === 0;
  }
  return {
    saved,
    remaining,
    pct,
    dailyRate,
    projectedDate,
    daysVsDeadline,
    perWeekNeeded,
    perMonthNeeded,
    onTrack,
  };
}

/** Amount needed per period to reach `remaining` by `deadline`. */
export function neededPer(
  remaining: number,
  deadline: ISODate,
  per: 'week' | 'month',
  today = todayISO(),
): number {
  const days = Math.max(1, diffDays(today, deadline));
  return Math.ceil((remaining / days) * (per === 'week' ? 7 : 30.4375));
}
