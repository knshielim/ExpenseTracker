import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { DEFAULT_CATEGORIES } from '@/data/categories';
import { uid } from '@/lib/id';
import { idbStorage, mirror, SCHEMA_VERSION, STORAGE_KEY } from '@/lib/storage';
import { advanceDate } from '@/lib/finance/recurring';
import { applyRules } from '@/lib/finance/rules';
import { todayISO } from '@/lib/dates';
import type {
  Account,
  AppNotification,
  Asset,
  Budget,
  Category,
  Challenge,
  Contribution,
  Debt,
  Goal,
  Recurring,
  Rule,
  Settings,
  SplitBill,
  Transaction,
} from '@/lib/types';
import { DEFAULT_SETTINGS } from './defaults';
import { migrate } from './migrations';
import type { DataSnapshot } from './types';

export type { DataSnapshot } from './types';

export type TxInput = Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'tags'> & {
  id?: string;
  tags?: string[];
};

type WithId = { id: string };
type ListKey = {
  [K in keyof DataSnapshot]: DataSnapshot[K] extends WithId[] ? K : never;
}[keyof DataSnapshot];

export interface DataActions {
  // generic list CRUD for simple collections
  upsert: <K extends ListKey>(key: K, item: DataSnapshot[K][number]) => void;
  remove: <K extends ListKey>(key: K, id: string) => void;
  reorder: <K extends ListKey>(key: K, ids: string[]) => void;

  updateSettings: (patch: Partial<Settings>) => void;

  addTransaction: (input: TxInput) => Transaction;
  addTransactions: (inputs: TxInput[]) => number;
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  bulkUpdate: (ids: string[], patch: (t: Transaction) => Partial<Transaction>) => void;
  trashTransactions: (ids: string[]) => void;
  restoreTransactions: (ids: string[]) => void;
  purgeTransactions: (ids: string[]) => void;
  purgeExpiredTrash: (now?: number) => number;

  addContribution: (goalId: string, c: Omit<Contribution, 'id'>) => { completed: boolean };
  removeContribution: (goalId: string, contributionId: string) => void;

  processRecurring: (today?: string) => number;
  confirmBill: (recurringId: string, today?: string) => void;
  skipBill: (recurringId: string) => void;

  mergeCategories: (fromId: string, intoId: string) => void;
  applyRulesRetroactively: (ruleIds?: string[]) => number;

  copyBudgetsFromMonth: (from: string, to: string) => number;

  pushNotification: (n: Omit<AppNotification, 'id' | 'createdAt' | 'read'> & { dedupeKey?: string }) => void;
  markNotificationsRead: (ids?: string[]) => void;

  replaceAll: (snapshot: DataSnapshot) => void;
  resetAll: () => void;
}

export type DataState = DataSnapshot & DataActions;

export function emptySnapshot(settings: Partial<Settings> = {}): DataSnapshot {
  return {
    settings: { ...DEFAULT_SETTINGS, ...settings },
    accounts: [],
    transactions: [],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    budgets: [],
    goals: [],
    recurring: [],
    rules: [],
    debts: [],
    assets: [],
    splitBills: [],
    challenges: [],
    notifications: [],
  };
}

const TRASH_DAYS = 30;

function goalSaved(g: Goal) {
  return g.contributions.reduce((a, c) => a + c.amount, 0);
}

export const useData = create<DataState>()(
  persist(
    (set, get) => ({
      ...emptySnapshot(),

      upsert: (key, item) =>
        set((s) => {
          const list = s[key] as WithId[];
          const exists = list.some((x) => x.id === item.id);
          return {
            [key]: exists ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item],
          } as Partial<DataState>;
        }),
      remove: (key, id) =>
        set((s) => ({ [key]: (s[key] as WithId[]).filter((x) => x.id !== id) }) as Partial<DataState>),
      reorder: (key, ids) =>
        set((s) => {
          const list = s[key] as (WithId & { order?: number })[];
          const pos = new Map(ids.map((id, i) => [id, i]));
          return {
            [key]: list.map((x) => (pos.has(x.id) ? { ...x, order: pos.get(x.id) } : x)),
          } as Partial<DataState>;
        }),

      updateSettings: (patch) =>
        set((s) => {
          if (patch.theme) mirror('saku-theme', patch.theme);
          if (patch.accent) mirror('saku-accent', patch.accent);
          return { settings: { ...s.settings, ...patch } };
        }),

      addTransaction: (input) => {
        const now = Date.now();
        const tx: Transaction = {
          tags: [],
          ...input,
          id: input.id ?? uid('tx'),
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({ transactions: [...s.transactions, tx] }));
        return tx;
      },
      addTransactions: (inputs) => {
        const now = Date.now();
        const txs = inputs.map((input, i) => ({
          tags: [],
          ...input,
          id: input.id ?? uid('tx'),
          createdAt: now + i,
          updatedAt: now + i,
        })) as Transaction[];
        set((s) => ({ transactions: [...s.transactions, ...txs] }));
        return txs.length;
      },
      updateTransaction: (id, patch) =>
        set((s) => ({
          transactions: s.transactions.map((t) =>
            t.id === id ? { ...t, ...patch, updatedAt: Date.now() } : t,
          ),
        })),
      bulkUpdate: (ids, patch) => {
        const idSet = new Set(ids);
        set((s) => ({
          transactions: s.transactions.map((t) =>
            idSet.has(t.id) ? { ...t, ...patch(t), updatedAt: Date.now() } : t,
          ),
        }));
      },
      trashTransactions: (ids) => {
        const idSet = new Set(ids);
        const now = Date.now();
        set((s) => ({
          transactions: s.transactions.map((t) => (idSet.has(t.id) ? { ...t, deletedAt: now } : t)),
        }));
      },
      restoreTransactions: (ids) => {
        const idSet = new Set(ids);
        set((s) => ({
          transactions: s.transactions.map((t) => {
            if (!idSet.has(t.id)) return t;
            const { deletedAt: _d, ...rest } = t;
            return rest;
          }),
        }));
      },
      purgeTransactions: (ids) => {
        const idSet = new Set(ids);
        set((s) => ({ transactions: s.transactions.filter((t) => !idSet.has(t.id)) }));
      },
      purgeExpiredTrash: (now = Date.now()) => {
        const cutoff = now - TRASH_DAYS * 86400000;
        const before = get().transactions.length;
        set((s) => ({ transactions: s.transactions.filter((t) => !t.deletedAt || t.deletedAt > cutoff) }));
        return before - get().transactions.length;
      },

      addContribution: (goalId, c) => {
        let completed = false;
        set((s) => ({
          goals: s.goals.map((g) => {
            if (g.id !== goalId) return g;
            const next: Goal = { ...g, contributions: [...g.contributions, { ...c, id: uid('c') }] };
            if (!g.completedAt && goalSaved(next) >= g.target) {
              next.completedAt = Date.now();
              completed = true;
            }
            return next;
          }),
        }));
        return { completed };
      },
      removeContribution: (goalId, contributionId) =>
        set((s) => ({
          goals: s.goals.map((g) => {
            if (g.id !== goalId) return g;
            const next = { ...g, contributions: g.contributions.filter((c) => c.id !== contributionId) };
            if (next.completedAt && goalSaved(next) < g.target) delete next.completedAt;
            return next;
          }),
        })),

      processRecurring: (today = todayISO()) => {
        const created: Transaction[] = [];
        const now = Date.now();
        const recurring = get().recurring.map((r) => {
          if (!r.autoCreate || r.paused) return r;
          let next = r.nextDate;
          let guard = 0;
          while (next <= today && (!r.endDate || next <= r.endDate) && guard++ < 400) {
            created.push({
              id: uid('tx'),
              ...r.template,
              tags: r.template.tags ?? [],
              currency: get().settings.currency,
              date: next,
              recurringId: r.id,
              createdAt: now,
              updatedAt: now,
            });
            next = advanceDate(next, r.frequency, r.interval);
          }
          return next === r.nextDate ? r : { ...r, nextDate: next };
        });
        if (created.length) set((s) => ({ recurring, transactions: [...s.transactions, ...created] }));
        return created.length;
      },
      confirmBill: (recurringId, today = todayISO()) => {
        const r = get().recurring.find((x) => x.id === recurringId);
        if (!r) return;
        const date = r.nextDate <= today ? r.nextDate : today;
        get().addTransaction({
          ...r.template,
          tags: r.template.tags ?? [],
          currency: get().settings.currency,
          date,
          recurringId: r.id,
        });
        set((s) => ({
          recurring: s.recurring.map((x) =>
            x.id === recurringId ? { ...x, nextDate: advanceDate(x.nextDate, x.frequency, x.interval) } : x,
          ),
        }));
      },
      skipBill: (recurringId) =>
        set((s) => ({
          recurring: s.recurring.map((x) =>
            x.id === recurringId ? { ...x, nextDate: advanceDate(x.nextDate, x.frequency, x.interval) } : x,
          ),
        })),

      mergeCategories: (fromId, intoId) =>
        set((s) => ({
          categories: s.categories
            .filter((c) => c.id !== fromId)
            .map((c) => (c.parentId === fromId ? { ...c, parentId: intoId } : c)),
          transactions: s.transactions.map((t) => ({
            ...t,
            categoryId: t.categoryId === fromId ? intoId : t.categoryId,
            splits: t.splits?.map((sp) => (sp.categoryId === fromId ? { ...sp, categoryId: intoId } : sp)),
          })),
          budgets: s.budgets.filter((b) => b.categoryId !== fromId),
          rules: s.rules.map((r) => (r.categoryId === fromId ? { ...r, categoryId: intoId } : r)),
          recurring: s.recurring.map((r) =>
            r.template.categoryId === fromId ? { ...r, template: { ...r.template, categoryId: intoId } } : r,
          ),
        })),
      applyRulesRetroactively: (ruleIds) => {
        const rules = ruleIds ? get().rules.filter((r) => ruleIds.includes(r.id)) : get().rules;
        let changed = 0;
        set((s) => ({
          transactions: s.transactions.map((t) => {
            if (t.type === 'transfer' || t.splits?.length) return t;
            const match = applyRules(rules, t);
            if (!match) return t;
            const tags = match.tags ? Array.from(new Set([...t.tags, ...match.tags])) : t.tags;
            if (match.categoryId === t.categoryId && tags.length === t.tags.length) return t;
            changed++;
            return { ...t, categoryId: match.categoryId, tags, updatedAt: Date.now() };
          }),
        }));
        return changed;
      },

      copyBudgetsFromMonth: (from, to) => {
        const src = get().budgets.filter((b) => b.month === from);
        const existing = new Set(
          get()
            .budgets.filter((b) => b.month === to)
            .map((b) => b.categoryId),
        );
        const add = src
          .filter((b) => !existing.has(b.categoryId))
          .map((b): Budget => ({ ...b, id: uid('b'), month: to }));
        set((s) => ({ budgets: [...s.budgets, ...add] }));
        return add.length;
      },

      pushNotification: ({ dedupeKey, ...n }) => {
        const id = dedupeKey ?? uid('n');
        if (get().notifications.some((x) => x.id === id)) return;
        set((s) => ({
          notifications: [{ ...n, id, createdAt: Date.now(), read: false }, ...s.notifications].slice(0, 60),
        }));
      },
      markNotificationsRead: (ids) =>
        set((s) => ({
          notifications: s.notifications.map((n) => (!ids || ids.includes(n.id) ? { ...n, read: true } : n)),
        })),

      replaceAll: (snapshot) => {
        mirror('saku-theme', snapshot.settings.theme);
        mirror('saku-accent', snapshot.settings.accent);
        set({ ...snapshot });
      },
      resetAll: () => {
        const keep = get().settings;
        set({
          ...emptySnapshot({
            theme: keep.theme,
            accent: keep.accent,
            name: keep.name,
            currency: keep.currency,
            onboarded: false,
          }),
        });
      },
    }),
    {
      name: STORAGE_KEY,
      version: SCHEMA_VERSION,
      storage: createJSONStorage(() => idbStorage),
      partialize: (s) => snapshotOf(s),
      migrate: (persisted, version) => migrate(persisted, version) as DataState,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<DataSnapshot>;
        return { ...current, ...p, settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) } };
      },
    },
  ),
);

export function snapshotOf(s: DataSnapshot): DataSnapshot {
  return {
    settings: s.settings,
    accounts: s.accounts,
    transactions: s.transactions,
    categories: s.categories,
    budgets: s.budgets,
    goals: s.goals,
    recurring: s.recurring,
    rules: s.rules,
    debts: s.debts,
    assets: s.assets,
    splitBills: s.splitBills,
    challenges: s.challenges,
    notifications: s.notifications,
  };
}

/** Convenience non-hook access for event handlers */
export const data = () => useData.getState();

// Re-export entity types used by forms
export type { Account, Asset, Budget, Category, Challenge, Debt, Goal, Recurring, Rule, SplitBill };
