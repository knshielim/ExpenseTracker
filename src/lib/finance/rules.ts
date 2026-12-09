import type { Rule, Transaction } from '../types';

function matches(rule: Rule, text: string | undefined): boolean {
  if (!text) return false;
  const a = text.toLowerCase().trim();
  const b = rule.value.toLowerCase().trim();
  if (!b) return false;
  switch (rule.operator) {
    case 'equals':
      return a === b;
    case 'startsWith':
      return a.startsWith(b);
    default:
      return a.includes(b);
  }
}

/** First matching rule wins (rules are evaluated in list order). */
export function applyRules(rules: Rule[], tx: Pick<Transaction, 'payee' | 'note'>): Rule | null {
  for (const r of rules) {
    if (matches(r, r.field === 'payee' ? tx.payee : tx.note)) return r;
  }
  return null;
}
