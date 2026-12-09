import type { Account, Transaction } from '@/lib/types';

let n = 0;
export function tx(partial: Partial<Transaction> = {}): Transaction {
  n++;
  return {
    id: `t${n}`,
    type: 'expense',
    amount: 1000,
    currency: 'MYR',
    accountId: 'a1',
    categoryId: 'food',
    tags: [],
    date: '2025-05-10',
    createdAt: 0,
    updatedAt: 0,
    ...partial,
  };
}
export function account(partial: Partial<Account> = {}): Account {
  return {
    id: 'a1',
    name: 'Bank',
    type: 'bank',
    currency: 'MYR',
    openingBalance: 0,
    color: '#000',
    icon: 'landmark',
    archived: false,
    order: 0,
    ...partial,
  };
}
