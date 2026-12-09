import type { DataSnapshot } from '@/store/types';
import type { Category, ISODate, MonthKey, Transaction } from '../types';
import {
  addDaysISO,
  currentMonthKey,
  dayOfPeriod,
  daysInPeriod,
  diffDays,
  eachDay,
  fromISO,
  periodOfMonth,
  shiftMonth,
  todayISO,
  type Period,
} from '../dates';
import { formatMoney, formatPercent, pctChange } from '../money';
import {
  accountBalance,
  baseAmount,
  categoryAverages,
  categoryBreakdown,
  periodTotals,
  topPayees,
  toBase,
} from '../finance/core';
import { budgetRows, underusedBudgets } from '../finance/budgets';
import { forecastPeriod } from '../finance/forecast';
import { goalProgress } from '../finance/goals';
import { healthScore, type HealthScore } from '../finance/health';
import { detectSubscriptions, occurrences } from '../finance/recurring';

export type InsightType = 'celebrate' | 'alert' | 'tip' | 'info';

export interface Insight {
  id: string;
  rule: string;
  type: InsightType;
  /** 1 (low) – 5 (urgent) */
  severity: number;
  title: string;
  message: string;
  metric?: string;
  action?: { label: string; href: string };
  categoryId?: string;
}

export interface InsightContext {
  data: Pick<
    DataSnapshot,
    'transactions' | 'accounts' | 'categories' | 'budgets' | 'goals' | 'recurring' | 'debts' | 'settings'
  >;
  today: ISODate;
  month: MonthKey;
  period: Period;
  prevPeriod: Period;
  base: string;
  fmt: (minor: number) => string;
  catName: (id: string) => string;
}

export function buildContext(
  data: InsightContext['data'],
  today = todayISO(),
  month?: MonthKey,
): InsightContext {
  const startDay = data.settings.monthStartDay;
  const m = month ?? currentMonthKey(startDay, today);
  const base = data.settings.currency;
  const cats = new Map<string, Category>(data.categories.map((c) => [c.id, c]));
  return {
    data,
    today,
    month: m,
    period: periodOfMonth(m, startDay),
    prevPeriod: periodOfMonth(shiftMonth(m, -1), startDay),
    base,
    fmt: (minor) => formatMoney(minor, base, { locale: data.settings.locale }),
    catName: (id) => cats.get(id)?.name ?? 'Other',
  };
}

const active = (ctx: InsightContext) => ctx.data.transactions.filter((t) => !t.deletedAt);

/** The same number of days into the previous period, for fair "so far" comparisons. */
function prevToDate(ctx: InsightContext): Period {
  const elapsed = Math.max(1, dayOfPeriod(ctx.period, ctx.today));
  const end = addDaysISO(ctx.prevPeriod.start, Math.min(elapsed, daysInPeriod(ctx.prevPeriod)) - 1);
  return { start: ctx.prevPeriod.start, end };
}
function toDate(ctx: InsightContext): Period {
  return { start: ctx.period.start, end: ctx.today < ctx.period.end ? ctx.today : ctx.period.end };
}

type Rule = (ctx: InsightContext) => Insight[];

/* 1 — month-over-month overall spend (to date) */
const momSpend: Rule = (ctx) => {
  const txs = active(ctx);
  const cur = periodTotals(txs, toDate(ctx), ctx.base).expense;
  const prev = periodTotals(txs, prevToDate(ctx), ctx.base).expense;
  const ch = pctChange(cur, prev);
  if (ch === null || cur === 0) return [];
  if (ch <= -3)
    return [
      {
        id: 'mom-spend',
        rule: 'mom-spend',
        type: 'celebrate',
        severity: 3,
        title: 'Great job!',
        message: `You've spent ${formatPercent(Math.abs(ch))} less than this time last month. Keep it up!`,
        metric: `${ctx.fmt(prev - cur)} saved so far`,
        action: { label: 'See report', href: '/reports' },
      },
    ];
  if (ch >= 10)
    return [
      {
        id: 'mom-spend',
        rule: 'mom-spend',
        type: 'alert',
        severity: 3,
        title: 'Spending is up',
        message: `You've spent ${formatPercent(ch)} more than at this point last month.`,
        metric: `+${ctx.fmt(cur - prev)}`,
        action: { label: 'Where did it go?', href: '/reports' },
      },
    ];
  return [
    {
      id: 'mom-spend',
      rule: 'mom-spend',
      type: 'info',
      severity: 1,
      title: 'Steady month',
      message: `Your spending is tracking close to last month (${formatPercent(ch, 1, true)}).`,
    },
  ];
};

/* 2 — category vs its 3-month average (projected to full month) */
const categoryVsAverage: Rule = (ctx) => {
  const txs = active(ctx);
  const avg = categoryAverages(txs, ctx.month, 3, ctx.base, ctx.data.settings.monthStartDay);
  const elapsed = Math.max(1, dayOfPeriod(ctx.period, ctx.today));
  const total = daysInPeriod(ctx.period);
  // Don't extrapolate wildly in the first week
  const factor = elapsed < 7 ? 1 : total / elapsed;
  const out: Insight[] = [];
  for (const c of categoryBreakdown(txs, toDate(ctx), ctx.base)) {
    const a = avg.get(c.categoryId);
    if (!a || a < 5000) continue;
    const projected = elapsed < 7 ? c.amount : c.amount * factor;
    const ch = pctChange(projected, a)!;
    if (ch >= 20 && c.amount > a * 0.5) {
      out.push({
        id: `cat-high-${c.categoryId}`,
        rule: 'category-vs-average',
        type: 'alert',
        severity: ch > 50 ? 4 : 3,
        title: 'High spending alert',
        message: `${ctx.catName(c.categoryId)} is on track to be ${formatPercent(ch, 0)} higher than your monthly average.`,
        metric: `${ctx.fmt(c.amount)} so far · avg ${ctx.fmt(a)}`,
        categoryId: c.categoryId,
        action: { label: 'View transactions', href: `/transactions?category=${c.categoryId}` },
      });
    }
  }
  return out.slice(0, 2);
};

/* 3 — biggest category improvement vs last month */
const categoryDrop: Rule = (ctx) => {
  const txs = active(ctx);
  const cur = new Map(categoryBreakdown(txs, toDate(ctx), ctx.base).map((c) => [c.categoryId, c.amount]));
  let best: { id: string; drop: number; pct: number } | null = null;
  for (const p of categoryBreakdown(txs, prevToDate(ctx), ctx.base)) {
    if (p.amount < 5000) continue;
    const c = cur.get(p.categoryId) ?? 0;
    const pct = ((p.amount - c) / p.amount) * 100;
    if (pct >= 25 && (!best || p.amount - c > best.drop))
      best = { id: p.categoryId, drop: p.amount - c, pct };
  }
  if (!best) return [];
  return [
    {
      id: `cat-drop-${best.id}`,
      rule: 'category-drop',
      type: 'celebrate',
      severity: 2,
      title: `Less on ${ctx.catName(best.id)}`,
      message: `${ctx.catName(best.id)} is down ${formatPercent(best.pct, 0)} compared with this point last month.`,
      metric: `${ctx.fmt(best.drop)} less`,
      categoryId: best.id,
    },
  ];
};

/* 4 — anomaly detection with z-score against payee or category history */
export function findAnomalies(txs: Transaction[], base: string, since: ISODate): Transaction[] {
  const groups = new Map<string, number[]>();
  for (const t of txs) {
    if (t.type !== 'expense' || t.date >= since) continue;
    const k = t.categoryId;
    const list = groups.get(k) ?? [];
    list.push(baseAmount(t, base));
    groups.set(k, list);
  }
  const out: Transaction[] = [];
  for (const t of txs) {
    if (t.type !== 'expense' || t.date < since) continue;
    const hist = groups.get(t.categoryId);
    if (!hist || hist.length < 8) continue;
    const mean = hist.reduce((a, b) => a + b, 0) / hist.length;
    const sd = Math.sqrt(hist.reduce((a, b) => a + (b - mean) ** 2, 0) / hist.length);
    const sorted = [...hist].sort((a, b) => a - b);
    const q3 = sorted[Math.floor(sorted.length * 0.75)];
    const q1 = sorted[Math.floor(sorted.length * 0.25)];
    const amt = baseAmount(t, base);
    const z = sd > 0 ? (amt - mean) / sd : 0;
    if (z > 3 && amt > q3 + 3 * (q3 - q1) && amt >= 5000) out.push(t);
  }
  return out.sort((a, b) => baseAmount(b, base) - baseAmount(a, base));
}
const anomalies: Rule = (ctx) =>
  findAnomalies(active(ctx), ctx.base, addDaysISO(ctx.today, -14))
    .slice(0, 2)
    .map((t) => ({
      id: `anomaly-${t.id}`,
      rule: 'anomaly',
      type: 'alert' as const,
      severity: 3,
      title: 'Unusually large purchase',
      message: `${t.payee ?? 'A purchase'} (${ctx.fmt(baseAmount(t, ctx.base))}) is much bigger than your usual ${ctx.catName(t.categoryId)} spend.`,
      metric: t.date,
      categoryId: t.categoryId,
      action: { label: 'Review', href: `/transactions?q=${encodeURIComponent(t.payee ?? '')}` },
    }));

/* 5 + 6 — month-end forecast and safe-to-spend */
const forecast: Rule = (ctx) => {
  if (ctx.today < ctx.period.start || ctx.today > ctx.period.end) return [];
  const f = forecastPeriod(active(ctx), ctx.data.recurring, ctx.period, ctx.base, ctx.today);
  if (f.projectedIncome === 0 && f.spentSoFar === 0) return [];
  const out: Insight[] = [];
  if (f.projectedNet < 0) {
    out.push({
      id: 'forecast',
      rule: 'forecast',
      type: 'alert',
      severity: 4,
      title: 'Heading for a shortfall',
      message: `At this pace you'll spend about ${ctx.fmt(f.projectedSpend)} this month — ${ctx.fmt(-f.projectedNet)} more than you earn.`,
      metric: `${f.daysLeft} days left`,
      action: { label: 'Adjust budgets', href: '/budget' },
    });
  } else {
    out.push({
      id: 'forecast',
      rule: 'forecast',
      type: 'info',
      severity: 2,
      title: 'Month-end forecast',
      message: `You're on track to finish the month with about ${ctx.fmt(f.projectedNet)} left over.`,
      metric: `Projected spend ${ctx.fmt(f.projectedSpend)}`,
    });
  }
  if (f.daysLeft > 0 && f.projectedIncome > 0) {
    out.push({
      id: 'safe-to-spend',
      rule: 'safe-to-spend',
      type: 'tip',
      severity: 2,
      title: 'Safe to spend',
      message: `You can spend about ${ctx.fmt(f.safeToSpendPerDay)} a day for the rest of the month and still save 10% of your income.`,
      metric: `${ctx.fmt(f.safeToSpendToday)} left today`,
    });
  }
  return out;
};

/* 7 — budget pace warnings */
const budgetPace: Rule = (ctx) => {
  const rows = budgetRows(
    ctx.month,
    ctx.data.budgets,
    active(ctx),
    ctx.data.categories,
    ctx.base,
    ctx.data.settings.monthStartDay,
    ctx.today,
  );
  return rows
    .filter((r) => r.status === 'over' || r.status === 'warning')
    .slice(0, 3)
    .map((r) => ({
      id: `budget-${r.budget.categoryId}`,
      rule: 'budget-pace',
      type: 'alert' as const,
      severity: r.status === 'over' ? 4 : 3,
      title:
        r.status === 'over'
          ? `${ctx.catName(r.budget.categoryId)} budget exceeded`
          : `${ctx.catName(r.budget.categoryId)} budget at ${Math.round(r.pct)}%`,
      message:
        r.status === 'over'
          ? `You're ${ctx.fmt(-r.remaining)} over your ${ctx.fmt(r.available)} budget.`
          : r.daysAhead > 0
            ? `You're ${r.daysAhead} days ahead of an even pace — ${ctx.fmt(r.remaining)} left.`
            : `${ctx.fmt(r.remaining)} left for the rest of the month.`,
      categoryId: r.budget.categoryId,
      action: { label: 'Open budget', href: '/budget' },
    }));
};

/* 8 — consistently under-used budgets */
const budgetUnderused: Rule = (ctx) =>
  underusedBudgets(
    ctx.month,
    ctx.data.budgets,
    active(ctx),
    ctx.data.categories,
    ctx.base,
    ctx.data.settings.monthStartDay,
  )
    .slice(0, 1)
    .map((u) => ({
      id: `underused-${u.categoryId}`,
      rule: 'budget-underused',
      type: 'tip' as const,
      severity: 1,
      title: 'Budget you could reallocate',
      message: `You've used only ${Math.round(u.avgUsedPct)}% of your ${ctx.catName(u.categoryId)} budget for 3 months. Move ${ctx.fmt(Math.round((u.limit - u.avgSpent) / 2))} to a goal?`,
      categoryId: u.categoryId,
      action: { label: 'Edit budgets', href: '/budget' },
    }));

/* 9 — subscriptions */
const subscriptions: Rule = (ctx) => {
  const subs = detectSubscriptions(active(ctx), ctx.base);
  if (subs.length < 2) return [];
  const yearly = subs.reduce((a, s) => a + s.yearlyCost, 0);
  return [
    {
      id: 'subscriptions',
      rule: 'subscriptions',
      type: 'info',
      severity: 2,
      title: `${subs.length} subscriptions found`,
      message: `Your regular subscriptions add up to ${ctx.fmt(yearly)} a year. Still using all of them?`,
      metric: `${ctx.fmt(Math.round(yearly / 12))}/month`,
      action: { label: 'Review', href: '/recurring' },
    },
  ];
};

/* 10 — savings rate trend over the last 3 complete months */
const savingsTrend: Rule = (ctx) => {
  const txs = active(ctx);
  const rates = [3, 2, 1].map(
    (i) =>
      periodTotals(txs, periodOfMonth(shiftMonth(ctx.month, -i), ctx.data.settings.monthStartDay), ctx.base)
        .savingsRate,
  );
  if (rates.some((r) => r === null)) return [];
  const [a, , c] = rates as number[];
  if (c - a >= 5)
    return [
      {
        id: 'savings-trend',
        rule: 'savings-trend',
        type: 'celebrate',
        severity: 2,
        title: 'Your savings rate is climbing',
        message: `From ${a.toFixed(0)}% to ${c.toFixed(0)}% over three months. That's real momentum.`,
      },
    ];
  if (a - c >= 5)
    return [
      {
        id: 'savings-trend',
        rule: 'savings-trend',
        type: 'tip',
        severity: 2,
        title: 'Savings rate slipping',
        message: `It went from ${a.toFixed(0)}% to ${c.toFixed(0)}% over three months. A small automatic transfer on payday can help.`,
      },
    ];
  return [];
};

/* 11 — financial health */
export function computeHealth(ctx: InsightContext): HealthScore {
  const txs = active(ctx);
  const startDay = ctx.data.settings.monthStartDay;
  const last = shiftMonth(ctx.month, -1);
  const lastTotals = periodTotals(txs, periodOfMonth(last, startDay), ctx.base);
  const rows = budgetRows(last, ctx.data.budgets, txs, ctx.data.categories, ctx.base, startDay, ctx.today);
  const adherence = rows.length ? rows.filter((r) => r.pct <= 100).length / rows.length : null;
  const avgExpense =
    [1, 2, 3].reduce(
      (a, i) => a + periodTotals(txs, periodOfMonth(shiftMonth(ctx.month, -i), startDay), ctx.base).expense,
      0,
    ) / 3;
  const liquid = ctx.data.accounts
    .filter((a) => !a.archived && a.type !== 'credit' && a.type !== 'investment')
    .reduce((s, a) => s + toBase(accountBalance(a, txs, ctx.base), a.currency, ctx.data.settings), 0);
  const debtPayments = ctx.data.debts.reduce((a, d) => a + d.minPayment, 0);
  return healthScore({
    savingsRate: lastTotals.savingsRate,
    budgetAdherence: adherence,
    emergencyMonths: avgExpense > 0 ? Math.max(0, liquid / avgExpense) : 0,
    debtRatio: lastTotals.income > 0 ? debtPayments / lastTotals.income : 0,
  });
}
const health: Rule = (ctx) => {
  if (active(ctx).length < 10) return [];
  const h = computeHealth(ctx);
  const weakest = [...h.components].sort((a, b) => a.score / a.max - b.score / b.max)[0];
  return [
    {
      id: 'health',
      rule: 'health',
      type: 'tip',
      severity: 1,
      title: `Health score ${h.score}/100 · ${h.grade}`,
      message: `Biggest opportunity: ${weakest.label.toLowerCase()}. ${weakest.tip}`,
      action: { label: 'See breakdown', href: '/insights' },
    },
  ];
};

/* 12 — goal ETA */
const goalEta: Rule = (ctx) => {
  const out: Insight[] = [];
  for (const g of ctx.data.goals) {
    if (g.completedAt || !g.deadline) continue;
    const p = goalProgress(g, ctx.today);
    if (p.daysVsDeadline === null) continue;
    if (p.daysVsDeadline >= 7) {
      const weeks = Math.round(p.daysVsDeadline / 7);
      out.push({
        id: `goal-${g.id}`,
        rule: 'goal-eta',
        type: 'celebrate',
        severity: 2,
        title: `${g.name} is ahead of schedule`,
        message: `At this pace you'll reach ${g.name} ${weeks >= 2 ? `${weeks} weeks` : `${p.daysVsDeadline} days`} early.`,
        action: { label: 'View goal', href: '/goals' },
      });
    } else if (p.daysVsDeadline < -7 && p.perWeekNeeded) {
      out.push({
        id: `goal-${g.id}`,
        rule: 'goal-eta',
        type: 'tip',
        severity: 3,
        title: `${g.name} needs a boost`,
        message: `Save ${ctx.fmt(p.perWeekNeeded)} a week to hit your deadline — you're currently behind.`,
        action: { label: 'Add money', href: '/goals' },
      });
    }
  }
  return out.slice(0, 2);
};

/* 13 — no-spend streaks */
export function noSpendStreak(txs: Transaction[], today: ISODate): { current: number; best: number } {
  const spendDays = new Set(
    txs.filter((t) => t.type === 'expense' && !t.recurringId && !t.deletedAt).map((t) => t.date),
  );
  let current = 0;
  for (let d = today; current < 365; d = addDaysISO(d, -1)) {
    if (spendDays.has(d)) break;
    current++;
  }
  let best = 0;
  let run = 0;
  for (const d of eachDay({ start: addDaysISO(today, -89), end: today })) {
    run = spendDays.has(d) ? 0 : run + 1;
    best = Math.max(best, run);
  }
  return { current, best };
}
const noSpend: Rule = (ctx) => {
  if (active(ctx).length < 5) return [];
  const days = eachDay(toDate(ctx));
  const spendDays = new Set(
    active(ctx)
      .filter((t) => t.type === 'expense' && !t.recurringId)
      .map((t) => t.date),
  );
  const noSpendDays = days.filter((d) => !spendDays.has(d)).length;
  const { current } = noSpendStreak(active(ctx), ctx.today);
  if (current >= 2)
    return [
      {
        id: 'no-spend',
        rule: 'no-spend',
        type: 'celebrate',
        severity: 2,
        title: `${current}-day no-spend streak 🔥`,
        message: `No discretionary spending for ${current} days. Your wallet says thank you.`,
      },
    ];
  if (noSpendDays >= 2)
    return [
      {
        id: 'no-spend',
        rule: 'no-spend',
        type: 'info',
        severity: 1,
        title: `${noSpendDays} no-spend days this month`,
        message: 'Days without discretionary spending add up. Can you beat it next month?',
      },
    ];
  return [];
};

/* 14 — small-purchase leakage */
const leakage: Rule = (ctx) => {
  const threshold = 1500;
  const small = active(ctx).filter(
    (t) =>
      t.type === 'expense' &&
      t.date >= ctx.period.start &&
      t.date <= ctx.today &&
      baseAmount(t, ctx.base) < threshold,
  );
  if (small.length < 10) return [];
  const total = small.reduce((a, t) => a + baseAmount(t, ctx.base), 0);
  return [
    {
      id: 'leakage',
      rule: 'leakage',
      type: 'tip',
      severity: 2,
      title: 'Small purchases add up',
      message: `${small.length} purchases under ${ctx.fmt(threshold)} added up to ${ctx.fmt(total)} this month.`,
      metric: `≈ ${ctx.fmt(Math.round((total / Math.max(1, dayOfPeriod(ctx.period, ctx.today))) * 365))} a year`,
    },
  ];
};

/* 15 — weekend vs weekday spending */
const weekendSpend: Rule = (ctx) => {
  let we = 0;
  let wd = 0;
  const range = { start: addDaysISO(ctx.today, -55), end: ctx.today };
  for (const t of active(ctx)) {
    if (t.type !== 'expense' || t.recurringId || t.date < range.start || t.date > range.end) continue;
    const day = fromISO(t.date).getDay();
    if (day === 0 || day === 6) we += baseAmount(t, ctx.base);
    else wd += baseAmount(t, ctx.base);
  }
  const perWeekend = we / 16; // 8 weeks × 2 days
  const perWeekday = wd / 40;
  if (perWeekday === 0 || perWeekend < perWeekday * 1.5) return [];
  return [
    {
      id: 'weekend',
      rule: 'weekend',
      type: 'info',
      severity: 1,
      title: 'Weekends cost more',
      message: `You spend about ${(perWeekend / perWeekday).toFixed(1)}× more on a weekend day than a weekday.`,
      metric: `${ctx.fmt(Math.round(perWeekend))} vs ${ctx.fmt(Math.round(perWeekday))} per day`,
    },
  ];
};

/* 16 — savings opportunity from a discretionary category */
const savingsOpportunity: Rule = (ctx) => {
  const avg = categoryAverages(active(ctx), ctx.month, 3, ctx.base, ctx.data.settings.monthStartDay);
  const discretionary = ['entertainment', 'shopping', 'food'];
  let best: { id: string; amount: number } | null = null;
  for (const id of discretionary) {
    const a = avg.get(id) ?? 0;
    if (a > (best?.amount ?? 0)) best = { id, amount: a };
  }
  if (!best || best.amount < 10000) return [];
  const save = Math.round((best.amount * 0.15) / 500) * 500;
  return [
    {
      id: 'opportunity',
      rule: 'savings-opportunity',
      type: 'tip',
      severity: 2,
      title: 'Savings opportunity',
      message: `You could save ${ctx.fmt(save)}/month by trimming ${ctx.catName(best.id).toLowerCase()} by 15%.`,
      metric: `${ctx.fmt(save * 12)} a year`,
      categoryId: best.id,
      action: { label: 'Try the what-if planner', href: '/planner' },
    },
  ];
};

/* 17 — upcoming bills in the next 7 days */
const upcomingBills: Rule = (ctx) => {
  const end = addDaysISO(ctx.today, 7);
  const due = ctx.data.recurring
    .filter((r) => r.isBill && !r.paused && r.template.type === 'expense')
    .flatMap((r) => occurrences(r, addDaysISO(ctx.today, -30), end).map((d) => ({ r, d })));
  if (!due.length) return [];
  const total = due.reduce((a, x) => a + x.r.template.amount, 0);
  const overdue = due.filter((x) => x.d < ctx.today && !x.r.autoCreate);
  return [
    {
      id: 'bills',
      rule: 'upcoming-bills',
      type: overdue.length ? 'alert' : 'info',
      severity: overdue.length ? 4 : 2,
      title: overdue.length
        ? `${overdue.length} bill${overdue.length > 1 ? 's' : ''} overdue`
        : `${due.length} bills due this week`,
      message: overdue.length
        ? `${overdue.map((x) => x.r.name).join(', ')} ${overdue.length > 1 ? 'are' : 'is'} waiting to be marked as paid.`
        : `${ctx.fmt(total)} in bills coming up in the next 7 days.`,
      action: { label: 'Open bills', href: '/recurring' },
    },
  ];
};

/* 18 — credit utilisation */
const creditUtilisation: Rule = (ctx) => {
  const out: Insight[] = [];
  for (const a of ctx.data.accounts) {
    if (a.type !== 'credit' || !a.creditLimit || a.archived) continue;
    const owed = -accountBalance(a, active(ctx), ctx.base);
    const pct = (owed / a.creditLimit) * 100;
    if (pct >= 30)
      out.push({
        id: `credit-${a.id}`,
        rule: 'credit-utilisation',
        type: 'alert',
        severity: pct > 70 ? 4 : 2,
        title: `${a.name} is ${Math.round(pct)}% used`,
        message: 'Keeping card utilisation under 30% helps your credit score and avoids interest surprises.',
        action: { label: 'View account', href: '/accounts' },
      });
  }
  return out;
};

/* 19 — income change */
const incomeChange: Rule = (ctx) => {
  const txs = active(ctx);
  const startDay = ctx.data.settings.monthStartDay;
  const a = periodTotals(txs, periodOfMonth(shiftMonth(ctx.month, -1), startDay), ctx.base).income;
  const b = periodTotals(txs, periodOfMonth(shiftMonth(ctx.month, -2), startDay), ctx.base).income;
  const ch = pctChange(a, b);
  if (ch === null || Math.abs(ch) < 10) return [];
  return [
    {
      id: 'income',
      rule: 'income-change',
      type: ch > 0 ? 'celebrate' : 'info',
      severity: 1,
      title: ch > 0 ? 'Income boost last month' : 'Income dipped last month',
      message:
        ch > 0
          ? `You earned ${formatPercent(ch, 0)} more than the month before. Consider saving part of the extra.`
          : `Income was ${formatPercent(Math.abs(ch), 0)} lower than the month before. Budgets may need a little slack.`,
    },
  ];
};

/* 20 — top merchant concentration */
const topMerchant: Rule = (ctx) => {
  const p = { start: addDaysISO(ctx.today, -29), end: ctx.today };
  const [top] = topPayees(active(ctx), p, ctx.base, 1);
  const total = periodTotals(active(ctx), p, ctx.base).expense;
  if (!top || total === 0 || top.count < 4) return [];
  const share = (top.amount / total) * 100;
  if (share < 8) return [];
  return [
    {
      id: 'merchant',
      rule: 'top-merchant',
      type: 'info',
      severity: 1,
      title: `Your favourite spot: ${top.payee}`,
      message: `${top.count} visits in 30 days — ${formatPercent(share, 0)} of your spending.`,
      metric: ctx.fmt(top.amount),
    },
  ];
};

export const RULES: Record<string, Rule> = {
  momSpend,
  categoryVsAverage,
  categoryDrop,
  anomalies,
  forecast,
  budgetPace,
  budgetUnderused,
  subscriptions,
  savingsTrend,
  health,
  goalEta,
  noSpend,
  leakage,
  weekendSpend,
  savingsOpportunity,
  upcomingBills,
  creditUtilisation,
  incomeChange,
  topMerchant,
};

const typeOrder: Record<InsightType, number> = { alert: 0, celebrate: 1, tip: 2, info: 3 };

export function generateInsights(ctx: InsightContext): Insight[] {
  const all: Insight[] = [];
  for (const rule of Object.values(RULES)) {
    try {
      all.push(...rule(ctx));
    } catch {
      /* a failing rule must never break the page */
    }
  }
  return all.sort((a, b) => b.severity - a.severity || typeOrder[a.type] - typeOrder[b.type]);
}

/** Days between two ISO dates — re-exported for UI convenience */
export { diffDays };
