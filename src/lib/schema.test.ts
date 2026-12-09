import { describe, expect, it } from 'vitest';
import { generateDemoData } from '@/data/demo';
import { makeBackup, parseBackup } from './schema';
import { migrate } from '@/store/migrations';

describe('backup schema', () => {
  it('round-trips demo data', () => {
    const snap = generateDemoData({ today: '2025-05-22' });
    const res = parseBackup(JSON.stringify(makeBackup(snap)));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.transactions).toHaveLength(snap.transactions.length);
      expect(res.summary.accounts).toBe(5);
    }
  });
  it('rejects garbage and foreign files with helpful errors', () => {
    expect(parseBackup('not json')).toMatchObject({ ok: false });
    const r = parseBackup(JSON.stringify({ hello: 'world' }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/Saku backup/);
    const future = makeBackup(generateDemoData({ today: '2025-05-22' }));
    future.version = 999;
    expect(parseBackup(JSON.stringify(future))).toMatchObject({ ok: false });
  });
  it('migrates v0 data forward without losing records', () => {
    const old = {
      settings: { currency: 'SGD' },
      accounts: [],
      transactions: [{ id: 'x' }],
      categories: [],
      budgets: [],
      goals: [],
      recurring: [],
      rules: [],
      debts: [],
    };
    const m = migrate(old, 0);
    expect(m.settings.currency).toBe('SGD');
    expect(m.settings.ai.enabled).toBe(false);
    expect(m.splitBills).toEqual([]);
    expect(m.transactions).toHaveLength(1);
  });
});
