import { useEffect } from 'react';
import { useData } from '@/store/data';
import { budgetRows } from '@/lib/finance/budgets';
import { goalProgress } from '@/lib/finance/goals';
import { buildContext, generateInsights } from '@/lib/insights';
import { addDaysISO, currentMonthKey, todayISO, formatDate } from '@/lib/dates';
import { formatMoney } from '@/lib/money';

/** Generates notifications (budget thresholds, bills due, goal milestones, insight of the day). Deduped by key. */
export function useNotifier(enabled: boolean) {
  const transactions = useData((s) => s.transactions);
  const budgets = useData((s) => s.budgets);
  const goals = useData((s) => s.goals);
  const recurring = useData((s) => s.recurring);
  const onboarded = useData((s) => s.settings.onboarded);

  useEffect(() => {
    if (!enabled || !onboarded) return;
    const h = setTimeout(() => {
      const s = useData.getState();
      const today = todayISO();
      const { currency, monthStartDay, locale } = s.settings;
      const fmt = (v: number) => formatMoney(v, currency, { locale });
      const month = currentMonthKey(monthStartDay, today);
      const catName = (id: string) => s.categories.find((c) => c.id === id)?.name ?? 'Category';
      for (const r of budgetRows(
        month,
        s.budgets,
        s.transactions,
        s.categories,
        currency,
        monthStartDay,
        today,
      )) {
        const threshold = r.pct >= 100 ? 100 : r.pct >= 80 ? 80 : 0;
        if (!threshold) continue;
        s.pushNotification({
          dedupeKey: `budget-${month}-${r.budget.categoryId}-${threshold}`,
          kind: 'budget',
          title:
            threshold === 100
              ? `${catName(r.budget.categoryId)} budget exceeded`
              : `${catName(r.budget.categoryId)} at ${Math.round(r.pct)}%`,
          body:
            threshold === 100
              ? `You've spent ${fmt(r.spent)} of ${fmt(r.available)}.`
              : `${fmt(r.remaining)} left for this month.`,
          href: '/budget',
        });
      }
      const soon = addDaysISO(today, 3);
      for (const r of s.recurring) {
        if (!r.isBill || r.paused || r.nextDate > soon) continue;
        s.pushNotification({
          dedupeKey: `bill-${r.id}-${r.nextDate}`,
          kind: 'bill',
          title:
            r.nextDate < today
              ? `${r.name} is overdue`
              : `${r.name} due ${r.nextDate === today ? 'today' : formatDate(r.nextDate, 'EEE d MMM')}`,
          body: `${fmt(r.template.amount)}${r.autoCreate ? ' · will be recorded automatically' : ' · tap to mark as paid'}`,
          href: '/recurring',
        });
      }
      for (const g of s.goals) {
        const p = goalProgress(g, today);
        const milestone = p.pct >= 100 ? 100 : p.pct >= 75 ? 75 : p.pct >= 50 ? 50 : p.pct >= 25 ? 25 : 0;
        if (!milestone) continue;
        s.pushNotification({
          dedupeKey: `goal-${g.id}-${milestone}`,
          kind: 'goal',
          title: milestone === 100 ? `🎉 ${g.name} complete!` : `${g.name} is ${milestone}% there`,
          body:
            milestone === 100
              ? 'You did it. Time to celebrate (responsibly).'
              : `${fmt(p.saved)} saved of ${fmt(g.target)}.`,
          href: '/goals',
        });
      }
      const [top] = generateInsights(buildContext(s, today)).filter((i) => i.type !== 'info');
      if (top) {
        s.pushNotification({
          dedupeKey: `insight-${today}`,
          kind: 'insight',
          title: `Insight of the day: ${top.title}`,
          body: top.message,
          href: '/insights',
        });
      }
    }, 800);
    return () => clearTimeout(h);
  }, [enabled, onboarded, transactions, budgets, goals, recurring]);
}
