import { z } from 'zod';
import { SCHEMA_VERSION } from './storage';
import { DEFAULT_SETTINGS } from '@/store/defaults';
import { migrate } from '@/store/migrations';
import type { DataSnapshot } from '@/store/types';

const id = z.string().min(1);
const minor = z.number().int();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const accountSchema = z.object({
  id,
  name: z.string(),
  type: z.enum(['cash', 'bank', 'ewallet', 'credit', 'savings', 'investment']),
  currency: z.string(),
  openingBalance: minor,
  creditLimit: minor.optional(),
  color: z.string(),
  icon: z.string(),
  archived: z.boolean(),
  order: z.number(),
});

export const transactionSchema = z.object({
  id,
  type: z.enum(['expense', 'income', 'transfer']),
  amount: minor.nonnegative(),
  currency: z.string(),
  fxRate: z.number().positive().optional(),
  accountId: z.string(),
  toAccountId: z.string().optional(),
  categoryId: z.string(),
  splits: z.array(z.object({ categoryId: z.string(), amount: minor })).optional(),
  payee: z.string().optional(),
  note: z.string().optional(),
  tags: z.array(z.string()).default([]),
  date: isoDate,
  time: z.string().optional(),
  receiptId: z.string().optional(),
  recurringId: z.string().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
  deletedAt: z.number().optional(),
});

export const categorySchema = z.object({
  id,
  name: z.string(),
  type: z.enum(['expense', 'income']),
  parentId: z.string().optional(),
  icon: z.string(),
  color: z.string(),
  order: z.number(),
});

const looseArray = z.array(z.object({ id }).passthrough()).default([]);

export const backupSchema = z.object({
  app: z.literal('saku'),
  version: z.number().int().min(0),
  exportedAt: z.string(),
  data: z
    .object({
      settings: z.object({}).passthrough(),
      accounts: z.array(accountSchema),
      transactions: z.array(transactionSchema),
      categories: z.array(categorySchema),
      budgets: z
        .array(
          z.object({
            id,
            categoryId: z.string(),
            month: z.string().regex(/^\d{4}-\d{2}$/),
            limit: minor,
            rollover: z.boolean(),
          }),
        )
        .default([]),
      goals: looseArray,
      recurring: looseArray,
      rules: looseArray,
      debts: looseArray,
      assets: looseArray,
      splitBills: looseArray,
      challenges: looseArray,
      notifications: looseArray,
    })
    .passthrough(),
});

export type Backup = z.infer<typeof backupSchema>;

export function makeBackup(snapshot: DataSnapshot) {
  return {
    app: 'saku' as const,
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: snapshot,
  };
}

export type ParseResult =
  | { ok: true; data: DataSnapshot; summary: Record<string, number>; version: number }
  | { ok: false; error: string };

/** Validate and migrate a backup file's JSON text. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file isn't valid JSON." };
  }
  const res = backupSchema.safeParse(raw);
  if (!res.success) {
    const issue = res.error.issues[0];
    return {
      ok: false,
      error: `This doesn't look like a Saku backup (${issue.path.join('.') || 'root'}: ${issue.message}).`,
    };
  }
  if (res.data.version > SCHEMA_VERSION)
    return {
      ok: false,
      error: 'This backup comes from a newer version of Saku. Please update the app first.',
    };
  const migrated = migrate(res.data.data, res.data.version);
  migrated.settings = { ...DEFAULT_SETTINGS, ...migrated.settings, onboarded: true };
  const summary = {
    accounts: migrated.accounts.length,
    transactions: migrated.transactions.length,
    categories: migrated.categories.length,
    budgets: migrated.budgets.length,
    goals: migrated.goals.length,
    recurring: migrated.recurring.length,
  };
  return { ok: true, data: migrated, summary, version: res.data.version };
}
