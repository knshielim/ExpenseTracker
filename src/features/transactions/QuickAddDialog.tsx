import { useMemo, useState } from 'react';
import { Zap, CornerDownLeft } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/components/ui/toast';
import { IconChip } from '@/components/CategoryIcon';
import { useData } from '@/store/data';
import { useUI } from '@/store/ui';
import { parseQuickAdd } from '@/lib/quickadd';
import { formatMoney } from '@/lib/money';
import { relativeDay, todayISO } from '@/lib/dates';
import { UNCATEGORISED_ID } from '@/data/categories';

const EXAMPLES = [
  '12.50 coffee kopi corner yesterday #treat',
  '+250 freelance gig',
  '8 nasi lemak with cash',
  '45 ridenow friday',
  'USD 9.99 icon pack',
];

export function QuickAddDialog() {
  const open = useUI((s) => s.quickAddOpen);
  const set = useUI((s) => s.set);
  const openTx = useUI((s) => s.openTx);
  const [text, setText] = useState('');
  const { accounts, categories, rules, transactions, settings } = useData();

  const parsed = useMemo(
    () =>
      text.trim()
        ? parseQuickAdd(text, {
            today: todayISO(),
            base: settings.currency,
            accounts,
            categories,
            rules,
            history: transactions.slice(-400),
          })
        : null,
    [text, accounts, categories, rules, transactions, settings.currency],
  );
  const fallbackAccount = accounts.filter((a) => !a.archived).sort((a, b) => a.order - b.order)[0];
  const category = categories.find(
    (c) => c.id === (parsed?.categoryId ?? (parsed?.type === 'income' ? 'other-income' : UNCATEGORISED_ID)),
  );
  const account = accounts.find((a) => a.id === parsed?.accountId) ?? fallbackAccount;

  const toTx = () =>
    parsed && {
      type: parsed.type,
      amount: parsed.amount ?? 0,
      currency: parsed.currency,
      fxRate: parsed.currency !== settings.currency ? settings.fxRates[parsed.currency] : undefined,
      accountId: account?.id ?? '',
      categoryId: category?.id ?? UNCATEGORISED_ID,
      payee: parsed.payee || undefined,
      tags: parsed.tags,
      date: parsed.date,
    };

  const close = () => {
    set({ quickAddOpen: false });
    setText('');
  };

  const save = () => {
    const tx = toTx();
    if (!tx || !parsed?.amount || !account) return;
    const created = useData.getState().addTransaction(tx);
    toast('Added', {
      description: `${tx.payee ?? category?.name} · ${formatMoney(tx.amount, tx.currency)}`,
      action: { label: 'Undo', onClick: () => useData.getState().purgeTransactions([created.id]) },
    });
    setText('');
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent title="Quick add" description="Type it like you'd say it. We'll do the rest." size="md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="relative">
            <Zap className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary-text" />
            <Input
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="12.50 coffee kopi corner yesterday #treat"
              className="h-12 pl-9 text-base"
              aria-label="Describe the transaction"
            />
          </div>
          {!account && (
            <p className="mt-2 text-sm text-warning-text">
              Add an account first so we know where the money lives.
            </p>
          )}
          {parsed ? (
            <div className="mt-4 rounded-xl border border-border bg-surface-2 p-4" aria-live="polite">
              <p className="mb-3 text-2xs font-semibold uppercase tracking-wider text-fg-subtle">Preview</p>
              <div className="flex items-center gap-3">
                {category && <IconChip icon={category.icon} color={category.color} />}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{parsed.payee || category?.name || 'Untitled'}</p>
                  <p className="text-xs text-fg-muted">
                    {relativeDay(parsed.date)} · {category?.name ?? 'Other'} · {account?.name}
                  </p>
                </div>
                <p
                  className={
                    parsed.type === 'income'
                      ? 'font-display text-lg font-semibold text-success-text'
                      : 'font-display text-lg font-semibold'
                  }
                >
                  {parsed.amount
                    ? `${parsed.type === 'income' ? '+' : '−'}${formatMoney(parsed.amount, parsed.currency)}`
                    : '—'}
                </p>
              </div>
              {parsed.recognised.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {parsed.recognised.map((r) => (
                    <Badge key={r}>{r}</Badge>
                  ))}
                </div>
              )}
              {!parsed.amount && (
                <p className="mt-2 text-xs text-warning-text">Add an amount, e.g. “12.50”.</p>
              )}
            </div>
          ) : (
            <div className="mt-4">
              <p className="mb-2 text-xs text-fg-subtle">Try one of these:</p>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setText(ex)}
                    className="rounded-full border border-border px-3 py-1 text-xs text-fg-muted hover:border-primary hover:text-primary-text"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              disabled={!parsed}
              onClick={() => {
                const tx = toTx();
                close();
                openTx({ defaults: tx ?? undefined });
              }}
            >
              Edit details
            </Button>
            <Button type="submit" disabled={!parsed?.amount || !account}>
              Save <CornerDownLeft />
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
