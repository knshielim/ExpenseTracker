import { useEffect, useMemo, useRef, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Calculator, ImagePlus, Plus, Split, Trash2, X } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { Segmented, Switch } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { AccountSelect, CategorySelect } from '@/components/CategorySelect';
import { useData } from '@/store/data';
import { useUI } from '@/store/ui';
import { CURRENCIES, formatMoney, parseAmount, toMajor } from '@/lib/money';
import { evaluate } from '@/lib/calc';
import { applyRules } from '@/lib/finance/rules';
import { guessCategory } from '@/lib/quickadd';
import { todayISO } from '@/lib/dates';
import { uid } from '@/lib/id';
import { fileToResizedDataUrl } from '@/lib/image';
import { deleteReceipt, loadReceipt, saveReceipt } from '@/lib/storage';
import type { Transaction, TxType } from '@/lib/types';
import { cn } from '@/lib/cn';
import { TRANSFER_CATEGORY_ID } from '@/data/categories';

const schema = z
  .object({
    type: z.enum(['expense', 'income', 'transfer']),
    amount: z.string().min(1, 'Enter an amount'),
    currency: z.string(),
    fxRate: z.string().optional(),
    accountId: z.string().min(1, 'Choose an account'),
    toAccountId: z.string().optional(),
    categoryId: z.string(),
    payee: z.string().max(80).optional(),
    note: z.string().max(500).optional(),
    tags: z.string().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date'),
    time: z.string().optional(),
    useSplits: z.boolean(),
    splits: z.array(z.object({ categoryId: z.string(), amount: z.string() })),
  })
  .superRefine((v, ctx) => {
    const amt = parseAmount(evaluate(v.amount)?.toString() ?? v.amount, v.currency);
    if (amt === null || amt <= 0)
      ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Enter an amount above zero' });
    if (v.type === 'transfer') {
      if (!v.toAccountId)
        ctx.addIssue({ code: 'custom', path: ['toAccountId'], message: 'Choose where the money goes' });
      if (v.toAccountId === v.accountId)
        ctx.addIssue({ code: 'custom', path: ['toAccountId'], message: 'Pick a different account' });
    } else if (!v.useSplits && !v.categoryId)
      ctx.addIssue({ code: 'custom', path: ['categoryId'], message: 'Choose a category' });
    if (v.useSplits && v.type !== 'transfer') {
      const total = v.splits.reduce((a, s) => a + (parseAmount(s.amount, v.currency) ?? 0), 0);
      if (amt !== null && total !== amt)
        ctx.addIssue({ code: 'custom', path: ['splits'], message: 'Split amounts must add up to the total' });
      if (v.splits.some((s) => !s.categoryId))
        ctx.addIssue({ code: 'custom', path: ['splits'], message: 'Each split needs a category' });
    }
    if (v.currency && v.fxRate !== undefined && v.fxRate !== '' && !(Number(v.fxRate) > 0))
      ctx.addIssue({ code: 'custom', path: ['fxRate'], message: 'Rate must be a positive number' });
  });
type FormValues = z.infer<typeof schema>;

const KEYS = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', '.', '0', '⌫', '+'];

function Keypad({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const press = (k: string) => {
    if (k === '⌫') onChange(value.slice(0, -1));
    else onChange(value + k);
  };
  const result = evaluate(value);
  return (
    <div className="mt-2 rounded-xl border border-border bg-surface-2 p-2">
      <div className="mb-2 flex items-center justify-between px-1 text-xs text-fg-muted">
        <span>Calculator</span>
        <span className="tabular">= {result ?? '—'}</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {KEYS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => press(k)}
            className={cn(
              'h-10 rounded-lg text-sm font-semibold transition-colors active:scale-95',
              /[÷×+-]/.test(k)
                ? 'bg-primary-soft text-primary-text hover:bg-primary/20'
                : 'bg-surface text-fg hover:bg-surface-3',
            )}
          >
            {k}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange('')}
          className="col-span-2 h-9 rounded-lg bg-surface text-xs font-medium text-fg-muted hover:bg-surface-3"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={() => result !== null && onChange(String(result))}
          className="col-span-2 h-9 rounded-lg bg-primary text-xs font-semibold text-primary-fg"
        >
          = Apply
        </button>
      </div>
    </div>
  );
}

function defaultsFor(tx: Partial<Transaction> | undefined, base: string, accountId: string): FormValues {
  const currency = tx?.currency ?? base;
  return {
    type: tx?.type ?? 'expense',
    amount: tx?.amount ? String(toMajor(tx.amount, currency)) : '',
    currency,
    fxRate: tx?.fxRate ? String(tx.fxRate) : '',
    accountId: tx?.accountId ?? accountId,
    toAccountId: tx?.toAccountId ?? '',
    categoryId: tx?.categoryId ?? '',
    payee: tx?.payee ?? '',
    note: tx?.note ?? '',
    tags: tx?.tags?.join(', ') ?? '',
    date: tx?.date ?? todayISO(),
    time: tx?.time ?? '',
    useSplits: !!tx?.splits?.length,
    splits:
      tx?.splits?.map((s) => ({ categoryId: s.categoryId, amount: String(toMajor(s.amount, currency)) })) ??
      [],
  };
}

export function TransactionDialog() {
  const { open, editId, defaults } = useUI((s) => s.tx);
  const closeTx = useUI((s) => s.closeTx);
  const settings = useData((s) => s.settings);
  const accounts = useData((s) => s.accounts);
  const transactions = useData((s) => s.transactions);
  const rules = useData((s) => s.rules);
  const editing = editId ? transactions.find((t) => t.id === editId) : undefined;
  const firstAccount = accounts.filter((a) => !a.archived).sort((a, b) => a.order - b.order)[0]?.id ?? '';

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultsFor(editing ?? defaults, settings.currency, firstAccount),
  });
  const { register, handleSubmit, watch, setValue, reset, formState, control } = form;
  const splits = useFieldArray({ control, name: 'splits' });
  const [keypad, setKeypad] = useState(false);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [receiptDirty, setReceiptDirty] = useState(false);
  const categoryTouched = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    reset(defaultsFor(editing ?? defaults, settings.currency, firstAccount));
    categoryTouched.current = !!(editing ?? defaults)?.categoryId;
    setKeypad(false);
    setReceiptDirty(false);
    setReceipt(null);
    if (editing?.receiptId) loadReceipt(editing.receiptId).then((r) => setReceipt(r ?? null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editId]);

  const type = watch('type');
  const currency = watch('currency');
  const amountStr = watch('amount');
  const payee = watch('payee');
  const useSplits = watch('useSplits');
  const splitValues = watch('splits');

  const payees = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of transactions)
      if (t.payee && !t.deletedAt) counts.set(t.payee, (counts.get(t.payee) ?? 0) + 1);
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 200)
      .map(([p]) => p);
  }, [transactions]);

  // Suggest a category from rules → history → keywords when the payee changes
  useEffect(() => {
    if (!payee || categoryTouched.current || type === 'transfer') return;
    const rule = applyRules(rules, { payee });
    const hist = [...transactions]
      .reverse()
      .find((t) => t.payee?.toLowerCase() === payee.toLowerCase() && t.type === type);
    const guess = rule?.categoryId ?? hist?.categoryId ?? guessCategory(payee, type);
    if (guess) setValue('categoryId', guess);
  }, [payee, type, rules, transactions, setValue]);

  useEffect(() => {
    if (type === 'transfer') setValue('categoryId', TRANSFER_CATEGORY_ID);
    else if (watch('categoryId') === TRANSFER_CATEGORY_ID) setValue('categoryId', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  useEffect(() => {
    if (currency !== settings.currency && !watch('fxRate'))
      setValue('fxRate', String(settings.fxRates[currency] ?? ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currency]);

  const total = parseAmount(String(evaluate(amountStr) ?? amountStr), currency) ?? 0;
  const splitTotal = splitValues.reduce((a, s) => a + (parseAmount(s.amount, currency) ?? 0), 0);

  const onSubmit = async (v: FormValues) => {
    const amount = parseAmount(String(evaluate(v.amount) ?? v.amount), v.currency)!;
    let receiptId = editing?.receiptId;
    if (receiptDirty) {
      if (receipt) {
        receiptId = receiptId ?? uid('rc');
        await saveReceipt(receiptId, receipt);
      } else if (receiptId) {
        await deleteReceipt(receiptId);
        receiptId = undefined;
      }
    }
    const payload: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'> = {
      type: v.type as TxType,
      amount,
      currency: v.currency,
      fxRate: v.currency !== settings.currency && v.fxRate ? Number(v.fxRate) : undefined,
      accountId: v.accountId,
      toAccountId: v.type === 'transfer' ? v.toAccountId : undefined,
      categoryId:
        v.type === 'transfer'
          ? TRANSFER_CATEGORY_ID
          : v.useSplits
            ? (v.splits[0]?.categoryId ?? '')
            : v.categoryId,
      splits:
        v.useSplits && v.type !== 'transfer'
          ? v.splits.map((s) => ({
              categoryId: s.categoryId,
              amount: parseAmount(s.amount, v.currency) ?? 0,
            }))
          : undefined,
      payee: v.payee?.trim() || undefined,
      note: v.note?.trim() || undefined,
      tags: (v.tags ?? '')
        .split(/[,#]/)
        .map((t) => t.trim().toLowerCase().replace(/\s+/g, '-'))
        .filter(Boolean),
      date: v.date,
      time: v.time || undefined,
      receiptId,
      recurringId: editing?.recurringId,
    };
    const store = useData.getState();
    const fmt = formatMoney(amount, v.currency, { locale: settings.locale });
    if (editing) {
      store.updateTransaction(editing.id, payload);
      toast('Transaction updated', { description: `${payload.payee ?? 'Entry'} · ${fmt}` });
    } else {
      const created = store.addTransaction(payload);
      toast(
        v.type === 'income' ? 'Income added' : v.type === 'transfer' ? 'Transfer recorded' : 'Expense added',
        {
          description: `${payload.payee ?? 'Entry'} · ${fmt}`,
          action: { label: 'Undo', onClick: () => store.purgeTransactions([created.id]) },
        },
      );
    }
    closeTx();
  };

  const onDelete = () => {
    if (!editing) return;
    const store = useData.getState();
    store.trashTransactions([editing.id]);
    toast('Moved to trash', {
      description: 'You can restore it for 30 days.',
      action: { label: 'Undo', onClick: () => store.restoreTransactions([editing.id]) },
    });
    closeTx();
  };

  const errors = formState.errors;
  const noAccounts = accounts.filter((a) => !a.archived).length === 0;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && closeTx()}>
      <DialogContent title={editing ? 'Edit transaction' : 'New transaction'} size="md">
        {noAccounts ? (
          <p className="py-6 text-center text-sm text-fg-muted">
            Add an account first (Accounts page) so we know where the money lives.
          </p>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Segmented<TxType>
              label="Transaction type"
              value={type}
              onChange={(v) => setValue('type', v)}
              className="w-full [&>button]:flex-1"
              options={[
                { value: 'expense', label: 'Expense' },
                { value: 'income', label: 'Income' },
                { value: 'transfer', label: 'Transfer' },
              ]}
            />

            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Field label="Amount" htmlFor="tx-amount" error={errors.amount?.message}>
                <div className="relative">
                  <Input
                    id="tx-amount"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0.00"
                    aria-invalid={!!errors.amount}
                    className="h-12 pr-12 font-display text-2xl font-semibold tabular"
                    {...register('amount')}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setKeypad((k) => !k)}
                    aria-pressed={keypad}
                    aria-label="Toggle calculator keypad"
                    className={cn(
                      'absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 transition-colors',
                      keypad ? 'bg-primary-soft text-primary-text' : 'text-fg-subtle hover:bg-surface-2',
                    )}
                  >
                    <Calculator className="size-4" />
                  </button>
                </div>
              </Field>
              <Field label="Currency" htmlFor="tx-currency">
                <Select id="tx-currency" className="h-12 w-24" {...register('currency')}>
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            {keypad && <Keypad value={amountStr} onChange={(v) => setValue('amount', v)} />}
            {currency !== settings.currency && (
              <Field
                label={`Exchange rate (1 ${currency} = ? ${settings.currency})`}
                htmlFor="tx-fx"
                error={errors.fxRate?.message}
                hint={
                  watch('fxRate') && total
                    ? `≈ ${formatMoney(Math.round(total * Number(watch('fxRate'))), settings.currency)} in ${settings.currency}`
                    : 'Stored with this transaction so history never changes.'
                }
              >
                <Input id="tx-fx" inputMode="decimal" {...register('fxRate')} />
              </Field>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label={type === 'transfer' ? 'From account' : 'Account'}
                htmlFor="tx-account"
                error={errors.accountId?.message}
              >
                <AccountSelect id="tx-account" {...register('accountId')} />
              </Field>
              {type === 'transfer' ? (
                <Field label="To account" htmlFor="tx-to" error={errors.toAccountId?.message}>
                  <AccountSelect
                    id="tx-to"
                    placeholder="Choose…"
                    exclude={watch('accountId')}
                    {...register('toAccountId')}
                  />
                </Field>
              ) : (
                !useSplits && (
                  <Field label="Category" htmlFor="tx-category" error={errors.categoryId?.message}>
                    <CategorySelect
                      id="tx-category"
                      type={type}
                      placeholder="Choose…"
                      {...register('categoryId', { onChange: () => (categoryTouched.current = true) })}
                    />
                  </Field>
                )
              )}
            </div>

            {type !== 'transfer' && (
              <div className="rounded-xl border border-border p-3">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <Split className="size-4 text-fg-subtle" /> Split across categories
                  </span>
                  <Switch
                    checked={useSplits}
                    onCheckedChange={(c) => {
                      setValue('useSplits', c);
                      if (c && splits.fields.length === 0) {
                        splits.append({ categoryId: watch('categoryId') || '', amount: amountStr });
                        splits.append({ categoryId: '', amount: '' });
                      }
                    }}
                    aria-label="Split across categories"
                  />
                </label>
                {useSplits && (
                  <div className="mt-3 space-y-2">
                    {splits.fields.map((f, i) => (
                      <div key={f.id} className="flex gap-2">
                        <CategorySelect
                          type={type}
                          placeholder="Category…"
                          className="flex-1"
                          aria-label={`Split ${i + 1} category`}
                          {...register(`splits.${i}.categoryId`)}
                        />
                        <Input
                          className="w-28 tabular"
                          inputMode="decimal"
                          placeholder="0.00"
                          aria-label={`Split ${i + 1} amount`}
                          {...register(`splits.${i}.amount`)}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Remove split"
                          onClick={() => splits.remove(i)}
                        >
                          <X />
                        </Button>
                      </div>
                    ))}
                    <div className="flex items-center justify-between">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => splits.append({ categoryId: '', amount: '' })}
                      >
                        <Plus /> Add split
                      </Button>
                      <span
                        className={cn(
                          'text-xs tabular',
                          splitTotal === total ? 'text-success-text' : 'text-warning-text',
                        )}
                      >
                        {formatMoney(splitTotal, currency)} of {formatMoney(total, currency)}
                        {splitTotal !== total && ` · ${formatMoney(total - splitTotal, currency)} left`}
                      </span>
                    </div>
                    {errors.splits && (
                      <p role="alert" className="text-xs text-danger-text">
                        {errors.splits.message ?? errors.splits.root?.message}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={type === 'income' ? 'From (payer)' : 'Payee / merchant'} htmlFor="tx-payee">
                <Input
                  id="tx-payee"
                  list="payee-options"
                  autoComplete="off"
                  placeholder={type === 'income' ? 'e.g. Employer' : 'e.g. Kopi Corner'}
                  {...register('payee')}
                />
                <datalist id="payee-options">
                  {payees.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </Field>
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <Field label="Date" htmlFor="tx-date" error={errors.date?.message}>
                  <Input id="tx-date" type="date" {...register('date')} />
                </Field>
                <Field label="Time" htmlFor="tx-time">
                  <Input id="tx-time" type="time" className="w-[110px]" {...register('time')} />
                </Field>
              </div>
            </div>

            <Field label="Tags" htmlFor="tx-tags" hint="Comma separated, e.g. treat, friends">
              <Input id="tx-tags" placeholder="treat, weekend" {...register('tags')} />
            </Field>
            <Field label="Note" htmlFor="tx-note">
              <Textarea
                id="tx-note"
                rows={2}
                placeholder="Anything worth remembering?"
                {...register('note')}
              />
            </Field>

            <div>
              <p className="mb-1.5 text-xs font-medium text-fg-muted">Receipt</p>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="sr-only"
                aria-label="Upload receipt image"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    setReceipt(await fileToResizedDataUrl(file));
                    setReceiptDirty(true);
                  } catch {
                    toast("Couldn't read that image", { tone: 'danger' });
                  }
                  e.target.value = '';
                }}
              />
              {receipt ? (
                <div className="flex items-center gap-3">
                  <img
                    src={receipt}
                    alt="Receipt preview"
                    className="size-16 rounded-lg border border-border object-cover"
                  />
                  <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
                    Replace
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setReceipt(null);
                      setReceiptDirty(true);
                    }}
                  >
                    Remove
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong px-3 py-3 text-sm text-fg-muted transition-colors hover:border-primary hover:text-primary-text"
                >
                  <ImagePlus className="size-4" /> Attach a photo (stays on this device)
                </button>
              )}
            </div>

            <DialogFooter>
              {editing && (
                <Button variant="danger-soft" onClick={onDelete} className="sm:mr-auto">
                  <Trash2 /> Delete
                </Button>
              )}
              <Button variant="secondary" onClick={closeTx}>
                Cancel
              </Button>
              <Button type="submit" disabled={formState.isSubmitting}>
                {editing
                  ? 'Save changes'
                  : type === 'income'
                    ? 'Add income'
                    : type === 'transfer'
                      ? 'Record transfer'
                      : 'Add expense'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
