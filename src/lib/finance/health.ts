export interface HealthInput {
  /** savings rate % for the latest full month (or current) */
  savingsRate: number | null;
  /** share of budgets within limit last month, 0–1; null if no budgets */
  budgetAdherence: number | null;
  /** liquid balance ÷ average monthly expense */
  emergencyMonths: number;
  /** monthly debt payments ÷ monthly income, 0–1 */
  debtRatio: number;
}

export interface HealthComponent {
  key: 'savings' | 'budget' | 'emergency' | 'debt';
  label: string;
  score: number; // 0–25
  max: number;
  value: string;
  tip: string;
}

export interface HealthScore {
  score: number; // 0–100
  grade: 'Thriving' | 'Steady' | 'Building' | 'Needs care';
  components: HealthComponent[];
}

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));

/** Four equally weighted components, 25 points each. */
export function healthScore(input: HealthInput): HealthScore {
  const sr = input.savingsRate ?? 0;
  const savings = Math.round(clamp(sr / 20) * 25); // 20%+ saved = full marks
  const budget = input.budgetAdherence === null ? 15 : Math.round(clamp(input.budgetAdherence) * 25);
  const emergency = Math.round(clamp(input.emergencyMonths / 6) * 25); // 6 months = full
  const debt = Math.round(clamp(1 - input.debtRatio / 0.36) * 25); // 36%+ DTI = 0
  const components: HealthComponent[] = [
    {
      key: 'savings',
      label: 'Savings rate',
      score: savings,
      max: 25,
      value: input.savingsRate === null ? 'No income yet' : `${sr.toFixed(0)}% of income`,
      tip:
        sr >= 20
          ? 'Brilliant — you keep at least a fifth of what you earn.'
          : 'Try paying yourself first: move 10–20% to savings the day income lands.',
    },
    {
      key: 'budget',
      label: 'Budget adherence',
      score: budget,
      max: 25,
      value:
        input.budgetAdherence === null
          ? 'No budgets set'
          : `${Math.round(input.budgetAdherence * 100)}% on target`,
      tip:
        input.budgetAdherence === null
          ? 'Set a few category budgets — even two or three make a difference.'
          : input.budgetAdherence >= 0.8
            ? 'You stick to your plan. Consider tightening a generous budget.'
            : 'A couple of budgets ran over. Check whether the limits are realistic.',
    },
    {
      key: 'emergency',
      label: 'Emergency fund',
      score: emergency,
      max: 25,
      value: `${input.emergencyMonths.toFixed(1)} months covered`,
      tip:
        input.emergencyMonths >= 6
          ? 'Six months of cushion — you can weather surprises calmly.'
          : `Aim for 3–6 months of expenses. You're at ${input.emergencyMonths.toFixed(1)}.`,
    },
    {
      key: 'debt',
      label: 'Debt load',
      score: debt,
      max: 25,
      value: `${Math.round(input.debtRatio * 100)}% of income`,
      tip:
        input.debtRatio === 0
          ? 'Debt-free. Keep credit card balances paid in full each month.'
          : 'Keep debt repayments under a third of income; the avalanche method saves the most interest.',
    },
  ];
  const score = savings + budget + emergency + debt;
  const grade = score >= 80 ? 'Thriving' : score >= 60 ? 'Steady' : score >= 40 ? 'Building' : 'Needs care';
  return { score, grade, components };
}
