import { format } from 'date-fns';
import { snapshotOf, useData } from '@/store/data';
import { makeBackup } from '@/lib/schema';
import { downloadText } from '@/lib/image';
import { toCSV } from '@/lib/csv';
import { toMajor } from '@/lib/money';
import { toast } from '@/components/ui/toast';
import type { Transaction } from '@/lib/types';

export function exportJSON() {
  const backup = makeBackup(snapshotOf(useData.getState()));
  downloadText(
    JSON.stringify(backup, null, 2),
    `saku-backup-${format(new Date(), 'yyyy-MM-dd')}.json`,
    'application/json',
  );
  toast('Backup downloaded', { description: 'Keep it somewhere safe — it contains all your data.' });
}

export function transactionsCSV(txs: Transaction[]): string {
  const s = useData.getState();
  const cat = new Map(s.categories.map((c) => [c.id, c.name]));
  const acc = new Map(s.accounts.map((a) => [a.id, a.name]));
  return toCSV(
    [
      'Date',
      'Time',
      'Type',
      'Amount',
      'Currency',
      'FX rate',
      'Account',
      'To account',
      'Category',
      'Payee',
      'Note',
      'Tags',
    ],
    txs
      .filter((t) => !t.deletedAt)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((t) => [
        t.date,
        t.time ?? '',
        t.type,
        (t.type === 'expense' ? -1 : 1) * toMajor(t.amount, t.currency),
        t.currency,
        t.fxRate ?? '',
        acc.get(t.accountId) ?? '',
        t.toAccountId ? (acc.get(t.toAccountId) ?? '') : '',
        t.type === 'transfer'
          ? 'Transfer'
          : t.splits?.length
            ? t.splits.map((sp) => cat.get(sp.categoryId)).join(' + ')
            : (cat.get(t.categoryId) ?? ''),
        t.payee ?? '',
        t.note ?? '',
        t.tags.join(' '),
      ]),
  );
}

export function exportTransactionsCSV(txs?: Transaction[]) {
  downloadText(
    transactionsCSV(txs ?? useData.getState().transactions),
    `saku-transactions-${format(new Date(), 'yyyy-MM-dd')}.csv`,
    'text/csv',
  );
  toast('CSV exported');
}
