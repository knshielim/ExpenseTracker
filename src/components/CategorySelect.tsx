import { forwardRef } from 'react';
import { Select } from '@/components/ui/input';
import { useData } from '@/store/data';
import type { Category } from '@/lib/types';

/** Native select with categories grouped by type and sub-categories indented. */
export const CategorySelect = forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & {
    type?: 'expense' | 'income' | 'all';
    placeholder?: string;
  }
>(({ type = 'all', placeholder, ...props }, ref) => {
  const categories = useData((s) => s.categories);
  const group = (t: 'expense' | 'income') => {
    const list = categories.filter((c) => c.type === t);
    const parents = list.filter((c) => !c.parentId).sort((a, b) => a.order - b.order);
    const out: { c: Category; depth: number }[] = [];
    for (const p of parents) {
      out.push({ c: p, depth: 0 });
      for (const ch of list.filter((x) => x.parentId === p.id).sort((a, b) => a.order - b.order))
        out.push({ c: ch, depth: 1 });
    }
    return out;
  };
  const render = (t: 'expense' | 'income') =>
    group(t).map(({ c, depth }) => (
      <option key={c.id} value={c.id}>
        {depth ? `   ↳ ${c.name}` : c.name}
      </option>
    ));
  return (
    <Select ref={ref} {...props}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {type === 'all' ? (
        <>
          <optgroup label="Expenses">{render('expense')}</optgroup>
          <optgroup label="Income">{render('income')}</optgroup>
        </>
      ) : (
        render(type)
      )}
    </Select>
  );
});
CategorySelect.displayName = 'CategorySelect';

export const AccountSelect = forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & { placeholder?: string; exclude?: string }
>(({ placeholder, exclude, ...props }, ref) => {
  const accounts = useData((s) => s.accounts);
  return (
    <Select ref={ref} {...props}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {accounts
        .filter((a) => !a.archived && a.id !== exclude)
        .sort((a, b) => a.order - b.order)
        .map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
    </Select>
  );
});
AccountSelect.displayName = 'AccountSelect';
