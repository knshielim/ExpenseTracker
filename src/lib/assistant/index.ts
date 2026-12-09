import { endOfWeek, format, startOfWeek, startOfYear, subWeeks } from 'date-fns';
import type { Category, MonthKey } from '../types';
import { addDaysISO, fromISO, iso, monthLabel, periodOfMonth, shiftMonth, type Period } from '../dates';
import { formatPercent, parseAmount, pctChange } from '../money';
import {
  accountBalance,
  categoryBreakdown,
  categorySpend,
  periodTotals,
  topPayees,
  toBase,
} from '../finance/core';
import { budgetRows } from '../finance/budgets';
import { forecastPeriod } from '../finance/forecast';
import { goalProgress } from '../finance/goals';
import { detectSubscriptions } from '../finance/recurring';
import { CATEGORY_KEYWORDS } from '../quickadd';
import { computeHealth, type InsightContext } from '../insights';

export type Intent =
  | 'spend'
  | 'income'
  | 'biggest-category'
  | 'top-merchants'
  | 'afford'
  | 'compare'
  | 'budget'
  | 'goals'
  | 'balance'
  | 'savings-rate'
  | 'subscriptions'
  | 'forecast'
  | 'health'
  | 'greeting'
  | 'help'
  | 'unknown';

export interface ChartDatum {
  label: string;
  value: number;
  color?: string;
}

export interface AssistantAnswer {
  intent: Intent;
  text: string;
  chart?: { kind: 'bar' | 'pie'; data: ChartDatum[] };
  table?: { headers: string[]; rows: string[][] };
  followUps: string[];
}

const MONTH_NAMES = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

export interface ParsedQuery {
  intent: Intent;
  periods: { label: string; period: Period }[];
  categoryId: string | null;
  amount: number | null;
}

function monthFromName(name: string, ctx: InsightContext): MonthKey | null {
  const idx = MONTH_NAMES.findIndex((m) => m === name || m.slice(0, 3) === name);
  if (idx < 0) return null;
  const [y, m] = ctx.month.split('-').map(Number);
  // the most recent occurrence of that month (this year or last)
  const year = idx + 1 > m ? y - 1 : y;
  return `${year}-${String(idx + 1).padStart(2, '0')}`;
}

export function parsePeriods(q: string, ctx: InsightContext): { label: string; period: Period }[] {
  const out: { label: string; period: Period }[] = [];
  const startDay = ctx.data.settings.monthStartDay;
  const today = fromISO(ctx.today);
  const ws = ctx.data.settings.weekStartsOn;
  if (/\blast month\b|\bprevious month\b/.test(q))
    out.push({ label: 'last month', period: periodOfMonth(shiftMonth(ctx.month, -1), startDay) });
  if (/\bthis month\b/.test(q)) out.push({ label: 'this month', period: ctx.period });
  if (/\blast week\b/.test(q)) {
    const s = startOfWeek(subWeeks(today, 1), { weekStartsOn: ws });
    out.push({ label: 'last week', period: { start: iso(s), end: iso(endOfWeek(s, { weekStartsOn: ws })) } });
  }
  if (/\bthis week\b/.test(q))
    out.push({
      label: 'this week',
      period: { start: iso(startOfWeek(today, { weekStartsOn: ws })), end: ctx.today },
    });
  if (/\btoday\b/.test(q)) out.push({ label: 'today', period: { start: ctx.today, end: ctx.today } });
  if (/\byesterday\b/.test(q)) {
    const y = addDaysISO(ctx.today, -1);
    out.push({ label: 'yesterday', period: { start: y, end: y } });
  }
  if (/\bthis year\b|\bytd\b/.test(q))
    out.push({ label: 'this year', period: { start: iso(startOfYear(today)), end: ctx.today } });
  const n = q.match(/\b(?:last|past) (\d+) (day|week|month)s?\b/);
  if (n) {
    const k = Number(n[1]);
    const days = n[2] === 'day' ? k : n[2] === 'week' ? k * 7 : k * 30;
    out.push({
      label: `the last ${k} ${n[2]}${k > 1 ? 's' : ''}`,
      period: { start: addDaysISO(ctx.today, -days + 1), end: ctx.today },
    });
  }
  for (const word of q.split(/[^a-z]+/)) {
    if (word.length < 3) continue;
    if (
      word === 'may' &&
      !/\bin may\b|\bmay\b.*\b(and|vs|versus)\b|\b(and|vs|versus)\b.*\bmay\b|^may\b|compare/.test(q)
    )
      continue;
    const key = monthFromName(word, ctx);
    if (key && !out.some((o) => o.label === monthLabel(key, 'MMMM'))) {
      out.push({ label: monthLabel(key, 'MMMM'), period: periodOfMonth(key, startDay) });
    }
  }
  return out;
}

export function findCategory(q: string, categories: Category[]): string | null {
  const byName = categories.find((c) => {
    const n = c.name.toLowerCase();
    return (
      q.includes(n) ||
      n.split(/\s*&\s*|\s+/).some((part) => part.length > 3 && new RegExp(`\\b${part}\\b`).test(q))
    );
  });
  if (byName) return byName.id;
  for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS)) {
    if (words.some((w) => new RegExp(`\\b${w}\\b`).test(q)) && categories.some((c) => c.id === cat))
      return cat;
  }
  if (/\b(eating out|dining|eat)\b/.test(q)) return 'food';
  return null;
}

export function parseQuery(raw: string, ctx: InsightContext): ParsedQuery {
  const q = raw.toLowerCase().replace(/[’']/g, "'").trim();
  const periods = parsePeriods(q, ctx);
  const categoryId = findCategory(q, ctx.data.categories);
  const amtMatch = q.match(
    /(?:rm|\$|€|£)\s?(\d[\d,]*(?:\.\d+)?)|(\d[\d,]*(?:\.\d+)?)\s?(?:rm|ringgit|dollars?)/,
  );
  const amount = amtMatch ? parseAmount(amtMatch[1] ?? amtMatch[2], ctx.base) : null;
  let intent: Intent = 'unknown';
  if (/^(hi|hello|hey|yo|good (morning|afternoon|evening))\b/.test(q)) intent = 'greeting';
  else if (/\bhelp\b|what can you do|examples?/.test(q)) intent = 'help';
  else if (/afford|can i (buy|get)|should i buy/.test(q)) intent = 'afford';
  else if (/compare|\bvs\b|versus|difference between/.test(q)) intent = 'compare';
  else if (
    /biggest|largest|most|top categor|where.*(money|spend).*go/.test(q) &&
    !/merchant|shop|store|place|payee/.test(q)
  )
    intent = 'biggest-category';
  else if (/merchant|shop|store|place|payee|where do i spend/.test(q)) intent = 'top-merchants';
  else if (/budget/.test(q)) intent = 'budget';
  else if (/goal|saving for|vacation|laptop|emergency fund/.test(q)) intent = 'goals';
  else if (/subscription|recurring/.test(q)) intent = 'subscriptions';
  else if (/savings rate|how much (did|do) i save|saved/.test(q)) intent = 'savings-rate';
  else if (/forecast|end of (the )?month|will i|on track|safe to spend|how much can i spend/.test(q))
    intent = 'forecast';
  else if (/health|score|how am i doing|doing ok/.test(q)) intent = 'health';
  else if (/balance|how much (money )?do i have|net worth|total money/.test(q)) intent = 'balance';
  else if (/earn|income|salary|made|make/.test(q)) intent = 'income';
  else if (/spen[dt]|cost|expense|paid|pay/.test(q) || categoryId) intent = 'spend';
  return { intent, periods, categoryId, amount };
}

const HELP_FOLLOWUPS = [
  'How much did I spend on food last month?',
  "What's my biggest expense category?",
  'Can I afford RM400 headphones?',
  'Compare last month and this month',
];

export function answer(raw: string, ctx: InsightContext): AssistantAnswer {
  const p = parseQuery(raw, ctx);
  const txs = ctx.data.transactions.filter((t) => !t.deletedAt);
  const startDay = ctx.data.settings.monthStartDay;
  const period = p.periods[0] ?? { label: 'this month', period: ctx.period };
  const catColor = (id: string) => ctx.data.categories.find((c) => c.id === id)?.color;
  const name = ctx.data.settings.name;

  if (!txs.length && !['greeting', 'help'].includes(p.intent)) {
    return {
      intent: p.intent,
      text: "I don't see any transactions yet. Add a few (or load demo data in Settings) and I'll have plenty to say!",
      followUps: ['What can you do?'],
    };
  }

  switch (p.intent) {
    case 'greeting':
      return {
        intent: p.intent,
        text: `Hi${name ? ` ${name}` : ''}! 👋 Ask me anything about your money — spending, budgets, goals or whether you can afford something.`,
        followUps: HELP_FOLLOWUPS,
      };
    case 'help':
      return {
        intent: p.intent,
        text: 'I run entirely on your device and can answer questions like these. Try one:',
        table: {
          headers: ['Topic', 'Example'],
          rows: [
            ['Spending', 'How much did I spend on transport this week?'],
            ['Categories', 'Where does my money go?'],
            ['Affordability', 'Can I afford RM250 shoes?'],
            ['Comparisons', 'Compare March and April'],
            ['Budgets & goals', 'How are my budgets?'],
            ['Forecast', 'Will I have money left at the end of the month?'],
          ],
        },
        followUps: HELP_FOLLOWUPS,
      };
    case 'spend': {
      if (p.categoryId) {
        const amount = categorySpend(txs, period.period, ctx.base, [
          p.categoryId,
          ...ctx.data.categories.filter((c) => c.parentId === p.categoryId).map((c) => c.id),
        ]);
        const total = periodTotals(txs, period.period, ctx.base).expense;
        const share = total ? (amount / total) * 100 : 0;
        return {
          intent: p.intent,
          text: `You spent **${ctx.fmt(amount)}** on ${ctx.catName(p.categoryId)} ${period.label} — ${formatPercent(share, 0)} of your total spending (${ctx.fmt(total)}).`,
          followUps: [
            `Compare ${ctx.catName(p.categoryId).toLowerCase()} last month and this month`,
            "What's my biggest expense category?",
            'How are my budgets?',
          ],
        };
      }
      const t = periodTotals(txs, period.period, ctx.base);
      const breakdown = categoryBreakdown(txs, period.period, ctx.base).slice(0, 5);
      return {
        intent: p.intent,
        text: `You spent **${ctx.fmt(t.expense)}** ${period.label} across ${t.count} transactions.`,
        chart: {
          kind: 'bar',
          data: breakdown.map((b) => ({
            label: ctx.catName(b.categoryId),
            value: b.amount,
            color: catColor(b.categoryId),
          })),
        },
        followUps: ['Where do I spend the most?', 'Will I have money left at the end of the month?'],
      };
    }
    case 'income': {
      const t = periodTotals(txs, period.period, ctx.base);
      const breakdown = categoryBreakdown(txs, period.period, ctx.base, 'income');
      return {
        intent: p.intent,
        text: `You earned **${ctx.fmt(t.income)}** ${period.label}${breakdown.length ? ` from ${breakdown.length} source${breakdown.length > 1 ? 's' : ''}` : ''}.`,
        table: breakdown.length
          ? {
              headers: ['Source', 'Amount'],
              rows: breakdown.map((b) => [ctx.catName(b.categoryId), ctx.fmt(b.amount)]),
            }
          : undefined,
        followUps: ["What's my savings rate?", 'How much did I spend this month?'],
      };
    }
    case 'biggest-category': {
      const b = categoryBreakdown(txs, period.period, ctx.base);
      if (!b.length)
        return { intent: p.intent, text: `No spending ${period.label} yet.`, followUps: HELP_FOLLOWUPS };
      return {
        intent: p.intent,
        text: `Your biggest expense category ${period.label} is **${ctx.catName(b[0].categoryId)}** at ${ctx.fmt(b[0].amount)} (${formatPercent(b[0].share, 0)} of spending).`,
        chart: {
          kind: 'pie',
          data: b
            .slice(0, 6)
            .map((x) => ({
              label: ctx.catName(x.categoryId),
              value: x.amount,
              color: catColor(x.categoryId),
            })),
        },
        followUps: [
          `How much did I spend on ${ctx.catName(b[0].categoryId).toLowerCase()} last month?`,
          'Where do I spend the most?',
        ],
      };
    }
    case 'top-merchants': {
      const top = topPayees(
        txs,
        p.periods[0]?.period ?? { start: addDaysISO(ctx.today, -29), end: ctx.today },
        ctx.base,
        5,
      );
      return {
        intent: p.intent,
        text: top.length
          ? `Your top places ${p.periods[0]?.label ?? 'in the last 30 days'}:`
          : 'No merchant data for that period.',
        table: {
          headers: ['Merchant', 'Visits', 'Total'],
          rows: top.map((t) => [t.payee, String(t.count), ctx.fmt(t.amount)]),
        },
        followUps: ["What's my biggest expense category?", 'Show my subscriptions'],
      };
    }
    case 'afford': {
      const price = p.amount;
      const f = forecastPeriod(txs, ctx.data.recurring, ctx.period, ctx.base, ctx.today);
      if (!price)
        return {
          intent: p.intent,
          text: 'How much does it cost? Try "Can I afford RM400 headphones?"',
          followUps: ['Can I afford RM400 headphones?'],
        };
      const leftover = f.projectedNet;
      const liquid = ctx.data.accounts
        .filter((a) => !a.archived && (a.type === 'bank' || a.type === 'cash' || a.type === 'ewallet'))
        .reduce((s, a) => s + toBase(accountBalance(a, txs, ctx.base), a.currency, ctx.data.settings), 0);
      const daysOfSafe = f.safeToSpendPerDay > 0 ? Math.ceil(price / f.safeToSpendPerDay) : null;
      let verdict: string;
      if (leftover - price >= leftover * 0.25 && leftover > price)
        verdict = `✅ **Yes, comfortably.** You're projected to have ${ctx.fmt(leftover)} left this month; after ${ctx.fmt(price)} you'd still keep ${ctx.fmt(leftover - price)}.`;
      else if (leftover > price)
        verdict = `🟡 **Yes, but it's tight.** It would use ${formatPercent((price / leftover) * 100, 0)} of what you're projected to have left this month (${ctx.fmt(leftover)}).`;
      else if (liquid > price * 3)
        verdict = `🟠 **Not from this month's budget.** You'd need to dip into savings — you have ${ctx.fmt(liquid)} in everyday accounts. Waiting until next payday is the calmer option.`;
      else
        verdict = `🔴 **Probably not right now.** It's more than you're projected to have left this month. Consider making it a goal instead.`;
      return {
        intent: p.intent,
        text: `${verdict}${daysOfSafe ? ` That's about ${daysOfSafe} day${daysOfSafe > 1 ? 's' : ''} of your safe-to-spend allowance.` : ''}`,
        followUps: ['Will I have money left at the end of the month?', 'How are my goals?'],
      };
    }
    case 'compare': {
      let [a, b] = p.periods;
      if (!a || !b) {
        a = {
          label: monthLabel(shiftMonth(ctx.month, -1), 'MMMM'),
          period: periodOfMonth(shiftMonth(ctx.month, -1), startDay),
        };
        b = { label: monthLabel(ctx.month, 'MMMM'), period: ctx.period };
      }
      if (a.period.start > b.period.start) [a, b] = [b, a];
      const ta = periodTotals(txs, a.period, ctx.base);
      const tb = periodTotals(txs, b.period, ctx.base);
      if (p.categoryId) {
        const ids = [p.categoryId];
        const ca = categorySpend(txs, a.period, ctx.base, ids);
        const cb = categorySpend(txs, b.period, ctx.base, ids);
        const ch = pctChange(cb, ca);
        return {
          intent: p.intent,
          text: `${ctx.catName(p.categoryId)}: ${ctx.fmt(ca)} in ${a.label} vs ${ctx.fmt(cb)} in ${b.label}${ch !== null ? ` (${formatPercent(ch, 0, true)})` : ''}.`,
          chart: {
            kind: 'bar',
            data: [
              { label: a.label, value: ca },
              { label: b.label, value: cb },
            ],
          },
          followUps: ["What's my biggest expense category?"],
        };
      }
      const ch = pctChange(tb.expense, ta.expense);
      return {
        intent: p.intent,
        text: `In ${b.label} you spent ${ctx.fmt(tb.expense)} vs ${ctx.fmt(ta.expense)} in ${a.label}${ch !== null ? ` — ${formatPercent(ch, 1, true)}` : ''}.${b.period.end > ctx.today ? ` (${b.label} isn't over yet.)` : ''}`,
        table: {
          headers: ['', a.label, b.label],
          rows: [
            ['Income', ctx.fmt(ta.income), ctx.fmt(tb.income)],
            ['Expenses', ctx.fmt(ta.expense), ctx.fmt(tb.expense)],
            ['Net', ctx.fmt(ta.net), ctx.fmt(tb.net)],
            [
              'Savings rate',
              ta.savingsRate === null ? '—' : `${ta.savingsRate.toFixed(0)}%`,
              tb.savingsRate === null ? '—' : `${tb.savingsRate.toFixed(0)}%`,
            ],
          ],
        },
        followUps: ['Where do I spend the most?', "What's my savings rate?"],
      };
    }
    case 'budget': {
      const rows = budgetRows(
        ctx.month,
        ctx.data.budgets,
        txs,
        ctx.data.categories,
        ctx.base,
        startDay,
        ctx.today,
      );
      if (!rows.length)
        return {
          intent: p.intent,
          text: 'You haven\'t set any budgets for this month yet. Head to Budget and try "Copy last month" or set a few limits.',
          followUps: ['How much did I spend this month?'],
        };
      const over = rows.filter((r) => r.status === 'over');
      const warn = rows.filter((r) => r.status === 'warning');
      return {
        intent: p.intent,
        text: over.length
          ? `${over.length} budget${over.length > 1 ? 's are' : ' is'} over: ${over.map((r) => ctx.catName(r.budget.categoryId)).join(', ')}. ${warn.length ? `${warn.length} more need attention.` : 'Everything else is fine.'}`
          : warn.length
            ? `No budgets are over yet, but keep an eye on ${warn.map((r) => ctx.catName(r.budget.categoryId)).join(', ')}.`
            : 'All your budgets are on track. Nice work! 🎉',
        table: {
          headers: ['Category', 'Spent', 'Left'],
          rows: rows
            .slice(0, 8)
            .map((r) => [
              ctx.catName(r.budget.categoryId),
              `${ctx.fmt(r.spent)} (${Math.round(r.pct)}%)`,
              ctx.fmt(r.remaining),
            ]),
        },
        followUps: ['Will I have money left at the end of the month?', 'How are my goals?'],
      };
    }
    case 'goals': {
      const goals = ctx.data.goals.filter((g) => !g.completedAt);
      if (!goals.length)
        return {
          intent: p.intent,
          text: 'No active goals yet. Create one on the Goals page — even a small one builds momentum.',
          followUps: ['Can I afford RM400 headphones?'],
        };
      return {
        intent: p.intent,
        text: `You have ${goals.length} active goal${goals.length > 1 ? 's' : ''}:`,
        table: {
          headers: ['Goal', 'Progress', 'ETA'],
          rows: goals.map((g) => {
            const gp = goalProgress(g, ctx.today);
            return [
              g.name,
              `${ctx.fmt(gp.saved)} / ${ctx.fmt(g.target)} (${Math.round(gp.pct)}%)`,
              gp.projectedDate ? format(fromISO(gp.projectedDate), 'MMM yyyy') : '—',
            ];
          }),
        },
        followUps: ["What's my savings rate?", 'Can I afford RM400 headphones?'],
      };
    }
    case 'balance': {
      const rows = ctx.data.accounts
        .filter((a) => !a.archived)
        .map((a) => ({ a, bal: toBase(accountBalance(a, txs, ctx.base), a.currency, ctx.data.settings) }));
      const total = rows.reduce((s, r) => s + r.bal, 0);
      return {
        intent: p.intent,
        text: `Your total balance across ${rows.length} accounts is **${ctx.fmt(total)}**.`,
        table: { headers: ['Account', 'Balance'], rows: rows.map((r) => [r.a.name, ctx.fmt(r.bal)]) },
        followUps: ['How much did I spend this month?', 'Will I have money left at the end of the month?'],
      };
    }
    case 'savings-rate': {
      const months = [3, 2, 1, 0].map((i) => shiftMonth(ctx.month, -i));
      const data = months.map((m) => ({
        label: monthLabel(m, 'MMM'),
        value: Math.max(
          0,
          Math.round(periodTotals(txs, periodOfMonth(m, startDay), ctx.base).savingsRate ?? 0),
        ),
      }));
      const t = periodTotals(txs, period.period, ctx.base);
      return {
        intent: p.intent,
        text:
          t.savingsRate === null
            ? `No income recorded ${period.label} yet.`
            : `You saved **${t.savingsRate.toFixed(0)}%** of your income ${period.label} (${ctx.fmt(t.net)}). A 20% rate is a great long-term target.`,
        chart: { kind: 'bar', data },
        followUps: ['How are my goals?', 'Compare last month and this month'],
      };
    }
    case 'subscriptions': {
      const subs = detectSubscriptions(txs, ctx.base);
      const yearly = subs.reduce((a, s) => a + s.yearlyCost, 0);
      return {
        intent: p.intent,
        text: subs.length
          ? `I found ${subs.length} regular payments costing **${ctx.fmt(yearly)}/year**.`
          : "I couldn't find any repeating payments yet.",
        table: subs.length
          ? {
              headers: ['Payee', 'Every', 'Amount'],
              rows: subs.map((s) => [s.payee, s.frequency.replace('ly', ''), ctx.fmt(s.amount)]),
            }
          : undefined,
        followUps: ['How much did I spend on entertainment this month?'],
      };
    }
    case 'forecast': {
      const f = forecastPeriod(txs, ctx.data.recurring, ctx.period, ctx.base, ctx.today);
      return {
        intent: p.intent,
        text:
          f.projectedNet >= 0
            ? `You're on track to end the month with about **${ctx.fmt(f.projectedNet)}** left. You can safely spend around ${ctx.fmt(f.safeToSpendPerDay)} a day for the next ${f.daysLeft} days.`
            : `At the current pace you'd overspend by about **${ctx.fmt(-f.projectedNet)}** this month. Trimming ${ctx.fmt(Math.ceil(-f.projectedNet / Math.max(1, f.daysLeft)))} a day would balance it.`,
        table: {
          headers: ['', 'Amount'],
          rows: [
            ['Spent so far', ctx.fmt(f.spentSoFar)],
            ['Bills still due', ctx.fmt(f.upcomingRecurring)],
            ['Projected spend', ctx.fmt(f.projectedSpend)],
            ['Projected income', ctx.fmt(f.projectedIncome)],
          ],
        },
        followUps: ['How are my budgets?', 'Can I afford RM400 headphones?'],
      };
    }
    case 'health': {
      const h = computeHealth(ctx);
      return {
        intent: p.intent,
        text: `Your financial health score is **${h.score}/100** — ${h.grade}.`,
        table: {
          headers: ['Area', 'Score', 'Status'],
          rows: h.components.map((c) => [c.label, `${c.score}/${c.max}`, c.value]),
        },
        followUps: ["What's my savings rate?", 'How are my budgets?'],
      };
    }
    default:
      return {
        intent: 'unknown',
        text: "I'm not sure I understood that. I'm a small offline assistant — try asking about spending, budgets, goals or affordability.",
        followUps: HELP_FOLLOWUPS,
      };
  }
}

/** Aggregated, privacy-preserving summary for an optional external LLM (never raw notes unless opted in). */
export function summaryForLLM(ctx: InsightContext): string {
  const txs = ctx.data.transactions.filter((t) => !t.deletedAt);
  const startDay = ctx.data.settings.monthStartDay;
  const months = [2, 1, 0].map((i) => shiftMonth(ctx.month, -i));
  const lines = months.map((m) => {
    const p = periodOfMonth(m, startDay);
    const t = periodTotals(txs, p, ctx.base);
    const cats = categoryBreakdown(txs, p, ctx.base)
      .slice(0, 8)
      .map((c) => `${ctx.catName(c.categoryId)} ${ctx.fmt(c.amount)}`)
      .join(', ');
    return `${monthLabel(m)}: income ${ctx.fmt(t.income)}, expenses ${ctx.fmt(t.expense)}; top categories: ${cats}`;
  });
  const goals = ctx.data.goals.map((g) => {
    const gp = goalProgress(g, ctx.today);
    return `${g.name}: ${ctx.fmt(gp.saved)} of ${ctx.fmt(g.target)}${g.deadline ? ` by ${g.deadline}` : ''}`;
  });
  const budgets = budgetRows(
    ctx.month,
    ctx.data.budgets,
    txs,
    ctx.data.categories,
    ctx.base,
    startDay,
    ctx.today,
  ).map((r) => `${ctx.catName(r.budget.categoryId)} ${ctx.fmt(r.spent)}/${ctx.fmt(r.available)}`);
  const notes = ctx.data.settings.ai.shareNotes
    ? `\nRecent transaction notes: ${txs
        .slice(-20)
        .map((t) => `${t.payee ?? ''} ${t.note ?? ''}`.trim())
        .filter(Boolean)
        .join('; ')}`
    : '';
  return `Today is ${ctx.today}. Currency ${ctx.base}.\n${lines.join('\n')}\nBudgets this month: ${budgets.join(', ') || 'none'}\nGoals: ${goals.join('; ') || 'none'}${notes}`;
}
