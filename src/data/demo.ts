import { addDays, addMonths, format, getDay, parseISO, startOfMonth } from 'date-fns';
import { emptySnapshot, type DataSnapshot } from '@/store/data';
import type {
  Account,
  AppNotification,
  Asset,
  Budget,
  Debt,
  Goal,
  Recurring,
  Rule,
  Settings,
  SplitBill,
  Transaction,
} from '@/lib/types';
import { advanceDate } from '@/lib/finance/recurring';
import { todayISO } from '@/lib/dates';

/** Small deterministic PRNG (mulberry32) so demo data is stable for a given seed. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

interface Merchant {
  payee: string;
  categoryId: string;
  min: number; // RM
  max: number;
  accounts: string[];
}

const FOOD: Merchant[] = [
  { payee: 'Kopi Corner', categoryId: 'food', min: 4.5, max: 12, accounts: ['ewallet', 'cash'] },
  { payee: 'Mamak Bistro', categoryId: 'food', min: 7, max: 18, accounts: ['cash', 'ewallet'] },
  { payee: 'Nasi Lemak Mak Long', categoryId: 'food', min: 5, max: 10, accounts: ['cash'] },
  { payee: 'Ramen Lab', categoryId: 'food', min: 22, max: 42, accounts: ['card', 'ewallet'] },
  { payee: 'Bubble Tea Co.', categoryId: 'food', min: 8, max: 14, accounts: ['ewallet'] },
  { payee: 'FoodRun Delivery', categoryId: 'food', min: 15, max: 38, accounts: ['card', 'ewallet'] },
  { payee: 'Office Cafeteria', categoryId: 'food', min: 8, max: 14, accounts: ['ewallet', 'cash'] },
  { payee: 'Banana Leaf House', categoryId: 'food', min: 14, max: 26, accounts: ['cash', 'card'] },
];
const TRANSPORT: Merchant[] = [
  { payee: 'RideNow', categoryId: 'transport', min: 8, max: 26, accounts: ['ewallet', 'card'] },
  { payee: 'Parking KL Sentral', categoryId: 'transport', min: 3, max: 8, accounts: ['ewallet'] },
];
const SHOPPING: Merchant[] = [
  { payee: 'ClickCart Online', categoryId: 'shopping', min: 19, max: 160, accounts: ['card', 'ewallet'] },
  { payee: 'Threadline Apparel', categoryId: 'shopping', min: 39, max: 129, accounts: ['card'] },
  { payee: 'Daiso-style Living', categoryId: 'shopping', min: 5.9, max: 35, accounts: ['ewallet', 'cash'] },
];
const FUN: Merchant[] = [
  { payee: 'CineMax', categoryId: 'entertainment', min: 16, max: 32, accounts: ['ewallet', 'card'] },
  { payee: 'Karaoke Box', categoryId: 'entertainment', min: 25, max: 45, accounts: ['cash', 'ewallet'] },
  { payee: 'GameVault Store', categoryId: 'entertainment', min: 15, max: 89, accounts: ['card'] },
  { payee: 'Bowling Alley', categoryId: 'entertainment', min: 20, max: 35, accounts: ['ewallet'] },
];
const GROCERIES: Merchant[] = [
  { payee: 'FreshMart', categoryId: 'groceries', min: 45, max: 130, accounts: ['card', 'bank'] },
  { payee: 'Pasar Pagi', categoryId: 'groceries', min: 15, max: 45, accounts: ['cash'] },
  { payee: '24/7 Mini Mart', categoryId: 'groceries', min: 4, max: 18, accounts: ['ewallet', 'cash'] },
];

export interface DemoOptions {
  seed?: number;
  months?: number;
  today?: string;
  name?: string;
  settings?: Partial<Settings>;
}

export function generateDemoData(opts: DemoOptions = {}): DataSnapshot {
  const rand = rng(opts.seed ?? 42);
  const today = opts.today ?? todayISO();
  const months = opts.months ?? 6;
  const todayD = parseISO(today);
  const start = startOfMonth(addMonths(todayD, -(months - 1)));
  const between = (a: number, b: number) => a + rand() * (b - a);
  const chance = (p: number) => rand() < p;
  const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const sen = (rm: number) => Math.round(rm * 100);
  // round to typical price endings (.00, .50, .90)
  const price = (min: number, max: number) => {
    const v = between(min, max);
    const ending = pick([0, 0.5, 0.9, 0.2, 0.8]);
    return sen(Math.floor(v) + ending);
  };

  const snap = emptySnapshot({
    name: opts.name ?? 'Keisha',
    onboarded: true,
    ...opts.settings,
  });

  const accounts: Account[] = [
    {
      id: 'acc_bank',
      name: 'Everyday Bank',
      type: 'bank',
      currency: 'MYR',
      openingBalance: sen(2150),
      color: '#0EA5E9',
      icon: 'landmark',
      archived: false,
      order: 0,
    },
    {
      id: 'acc_ewallet',
      name: 'TapPay Wallet',
      type: 'ewallet',
      currency: 'MYR',
      openingBalance: sen(520),
      color: '#6366F1',
      icon: 'smartphone',
      archived: false,
      order: 1,
    },
    {
      id: 'acc_cash',
      name: 'Cash',
      type: 'cash',
      currency: 'MYR',
      openingBalance: sen(120),
      color: '#F59E0B',
      icon: 'wallet',
      archived: false,
      order: 2,
    },
    {
      id: 'acc_card',
      name: 'Rewards Card',
      type: 'credit',
      currency: 'MYR',
      openingBalance: sen(-420),
      creditLimit: sen(5000),
      color: '#EC4899',
      icon: 'credit-card',
      archived: false,
      order: 3,
    },
    {
      id: 'acc_savings',
      name: 'Savings Pocket',
      type: 'savings',
      currency: 'MYR',
      openingBalance: sen(6200),
      color: '#10B981',
      icon: 'piggy-bank',
      archived: false,
      order: 4,
    },
  ];
  const accId: Record<string, string> = {
    bank: 'acc_bank',
    ewallet: 'acc_ewallet',
    cash: 'acc_cash',
    card: 'acc_card',
    savings: 'acc_savings',
  };

  const txs: Transaction[] = [];
  let n = 0;
  const add = (
    t: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'currency' | 'tags'> & {
      tags?: string[];
      currency?: string;
    },
  ) => {
    if (t.date > today) return;
    const ts = parseISO(t.date).getTime() + n;
    txs.push({ currency: 'MYR', tags: [], ...t, id: `demo_tx_${++n}`, createdAt: ts, updatedAt: ts });
  };
  const time = (h1: number, h2: number) => {
    const h = Math.floor(between(h1, h2));
    const m = pick(['05', '12', '20', '34', '41', '48', '55']);
    return `${String(h).padStart(2, '0')}:${m}`;
  };
  const spend = (m: Merchant, date: string, extra: Partial<Transaction> = {}) =>
    add({
      type: 'expense',
      amount: price(m.min, m.max),
      accountId: accId[pick(m.accounts)],
      categoryId: m.categoryId,
      payee: m.payee,
      date,
      time: time(8, 22),
      ...extra,
    });

  // Recurring templates (ids referenced by generated entries)
  const recurring: Recurring[] = [
    {
      id: 'rec_salary',
      name: 'Salary',
      template: {
        type: 'income',
        amount: sen(3850),
        accountId: 'acc_bank',
        categoryId: 'salary',
        payee: 'Brightpath Tech Sdn Bhd',
      },
      frequency: 'monthly',
      interval: 1,
      nextDate: '',
      autoCreate: true,
      isBill: false,
    },
    {
      id: 'rec_rent',
      name: 'Room rent',
      template: {
        type: 'expense',
        amount: sen(750),
        accountId: 'acc_bank',
        categoryId: 'housing',
        payee: 'Landlord — Mr. Tan',
      },
      frequency: 'monthly',
      interval: 1,
      nextDate: '',
      autoCreate: true,
      isBill: true,
    },
    {
      id: 'rec_stream',
      name: 'StreamFlix',
      template: {
        type: 'expense',
        amount: sen(17.9),
        accountId: 'acc_card',
        categoryId: 'subscriptions',
        payee: 'StreamFlix',
      },
      frequency: 'monthly',
      interval: 1,
      nextDate: '',
      autoCreate: true,
      isBill: true,
    },
    {
      id: 'rec_music',
      name: 'TuneBox Music',
      template: {
        type: 'expense',
        amount: sen(15.9),
        accountId: 'acc_card',
        categoryId: 'subscriptions',
        payee: 'TuneBox Music',
      },
      frequency: 'monthly',
      interval: 1,
      nextDate: '',
      autoCreate: true,
      isBill: true,
    },
    {
      id: 'rec_gym',
      name: 'FitHub Gym',
      template: {
        type: 'expense',
        amount: sen(89),
        accountId: 'acc_bank',
        categoryId: 'health',
        payee: 'FitHub Gym',
      },
      frequency: 'monthly',
      interval: 1,
      nextDate: '',
      autoCreate: true,
      isBill: true,
    },
    {
      id: 'rec_phone',
      name: 'Mobile plan',
      template: {
        type: 'expense',
        amount: sen(35),
        accountId: 'acc_bank',
        categoryId: 'bills',
        payee: 'Celcom-style Mobile',
      },
      frequency: 'monthly',
      interval: 1,
      nextDate: '',
      autoCreate: false,
      isBill: true,
    },
    {
      id: 'rec_internet',
      name: 'Home internet (share)',
      template: {
        type: 'expense',
        amount: sen(50),
        accountId: 'acc_bank',
        categoryId: 'bills',
        payee: 'FibreNet Home',
      },
      frequency: 'monthly',
      interval: 1,
      nextDate: '',
      autoCreate: false,
      isBill: true,
    },
    {
      id: 'rec_cloud',
      name: 'CloudDrive storage',
      template: {
        type: 'expense',
        amount: sen(4.9),
        accountId: 'acc_card',
        categoryId: 'subscriptions',
        payee: 'CloudDrive',
      },
      frequency: 'monthly',
      interval: 1,
      nextDate: '',
      autoCreate: true,
      isBill: true,
    },
    {
      id: 'rec_save',
      name: 'Pay yourself first',
      template: {
        type: 'transfer',
        amount: sen(400),
        accountId: 'acc_bank',
        toAccountId: 'acc_savings',
        categoryId: 'transfer',
        note: 'Automatic savings',
      },
      frequency: 'monthly',
      interval: 1,
      nextDate: '',
      autoCreate: true,
      isBill: false,
    },
  ];
  const recDay: Record<string, number> = {
    rec_salary: 25,
    rec_rent: 1,
    rec_stream: 5,
    rec_music: 12,
    rec_gym: 3,
    rec_phone: 18,
    rec_internet: 22,
    rec_cloud: 9,
    rec_save: 26,
  };

  for (let m = 0; m < months; m++) {
    const monthStart = addMonths(start, m);
    const ym = format(monthStart, 'yyyy-MM');
    for (const r of recurring) {
      const date = `${ym}-${String(recDay[r.id]).padStart(2, '0')}`;
      add({ ...r.template, date, recurringId: r.id, time: '09:00' });
    }
    // Small side income
    if (chance(0.6)) {
      add({
        type: 'income',
        amount: sen(pick([150, 200, 280, 350])),
        accountId: 'acc_bank',
        categoryId: 'freelance',
        payee: 'Freelance design gig',
        date: `${ym}-${String(Math.floor(between(8, 20))).padStart(2, '0')}`,
        note: 'Logo/poster project',
      });
    }
    // Card payment from bank around the 15th
    add({
      type: 'transfer',
      amount: sen(Math.round(between(650, 950))),
      accountId: 'acc_bank',
      toAccountId: 'acc_card',
      categoryId: 'transfer',
      note: 'Credit card payment',
      date: `${ym}-15`,
    });
    // Interest on savings
    add({
      type: 'income',
      amount: sen(between(8, 14)),
      accountId: 'acc_savings',
      categoryId: 'interest',
      payee: 'Savings Pocket interest',
      date: `${ym}-28`,
    });
  }

  // Day-by-day discretionary spending
  const isRecentMonth = (d: Date) => format(d, 'yyyy-MM') === format(todayD, 'yyyy-MM');
  for (let d = start; iso(d) <= today; d = addDays(d, 1)) {
    const date = iso(d);
    const dow = getDay(d);
    const weekend = dow === 0 || dow === 6;
    // A few deliberate no-spend days
    if (!weekend && chance(0.1)) continue;
    // Spend slightly less in the current month (to show progress)
    const frugal = isRecentMonth(d) ? 0.85 : 1;
    const meals = weekend ? pick([1, 2, 2, 3]) : pick([1, 1, 2, 2]);
    for (let i = 0; i < meals; i++)
      if (chance(0.9 * frugal)) spend(pick(FOOD), date, weekend && chance(0.3) ? { tags: ['weekend'] } : {});
    if (chance(0.25))
      spend(
        pick(FOOD.filter((f) => f.payee === 'Kopi Corner' || f.payee === 'Bubble Tea Co.')),
        date,
        chance(0.3) ? { tags: ['treat'] } : {},
      );
    if (!weekend && chance(0.45)) spend(TRANSPORT[0], date);
    if (weekend && chance(0.5)) spend(pick(TRANSPORT), date);
    if (dow === 6 && chance(0.85)) spend(GROCERIES[0], date);
    if (dow === 0 && chance(0.5)) spend(GROCERIES[1], date);
    if (chance(0.12)) spend(GROCERIES[2], date);
    if (chance(0.09 * frugal)) spend(pick(SHOPPING), date);
    if (weekend && chance(0.35 * frugal)) spend(pick(FUN), date, { tags: ['friends'] });
    // e-wallet top-up every Monday
    if (dow === 1)
      add({
        type: 'transfer',
        amount: sen(pick([150, 200, 200])),
        accountId: 'acc_bank',
        toAccountId: 'acc_ewallet',
        categoryId: 'transfer',
        note: 'E-wallet top-up',
        date,
      });
    // ATM withdrawal fortnightly
    if (dow === 5)
      add({
        type: 'transfer',
        amount: sen(pick([80, 100, 100])),
        accountId: 'acc_bank',
        toAccountId: 'acc_cash',
        categoryId: 'transfer',
        note: 'ATM withdrawal',
        date,
      });
    // LRT card top-up
    if (dow === 1 && chance(0.5))
      add({
        type: 'expense',
        amount: sen(50),
        accountId: 'acc_ewallet',
        categoryId: 'transport',
        payee: 'Transit Card Reload',
        date,
      });
  }

  // One-off life events
  const mo = (k: number, day: number) => iso(addDays(addMonths(start, k), day - 1));
  add({
    type: 'expense',
    amount: sen(25),
    accountId: 'acc_cash',
    categoryId: 'personal',
    payee: 'Barber Studio',
    date: mo(0, 7),
  });
  add({
    type: 'expense',
    amount: sen(25),
    accountId: 'acc_cash',
    categoryId: 'personal',
    payee: 'Barber Studio',
    date: mo(2, 9),
  });
  add({
    type: 'expense',
    amount: sen(28),
    accountId: 'acc_cash',
    categoryId: 'personal',
    payee: 'Barber Studio',
    date: mo(4, 6),
  });
  add({
    type: 'expense',
    amount: sen(45),
    accountId: 'acc_bank',
    categoryId: 'health',
    payee: 'Klinik Sejahtera',
    date: mo(1, 14),
    note: 'Flu check-up',
  });
  add({
    type: 'expense',
    amount: sen(18.5),
    accountId: 'acc_ewallet',
    categoryId: 'health',
    payee: 'Pharmacy Plus',
    date: mo(1, 14),
  });
  add({
    type: 'expense',
    amount: sen(129),
    accountId: 'acc_card',
    categoryId: 'education',
    payee: 'SkillUp Courses',
    date: mo(1, 20),
    note: 'React & TypeScript course',
    tags: ['career'],
  });
  add({
    type: 'expense',
    amount: sen(268),
    accountId: 'acc_card',
    categoryId: 'travel',
    payee: 'Budget Air',
    date: mo(2, 3),
    note: 'Flights to Penang',
    tags: ['penang-trip'],
  });
  add({
    type: 'expense',
    amount: sen(190),
    accountId: 'acc_card',
    categoryId: 'travel',
    payee: 'Georgetown Guesthouse',
    date: mo(2, 17),
    tags: ['penang-trip'],
  });
  add({
    type: 'expense',
    amount: sen(85),
    accountId: 'acc_cash',
    categoryId: 'food',
    payee: 'Hawker Street Food',
    date: mo(2, 18),
    tags: ['penang-trip'],
  });
  add({
    type: 'expense',
    amount: sen(80),
    accountId: 'acc_bank',
    categoryId: 'gifts',
    payee: 'Duit raya for cousins',
    date: mo(3, 2),
    tags: ['family'],
  });
  add({
    type: 'expense',
    amount: sen(150),
    accountId: 'acc_bank',
    categoryId: 'gifts',
    payee: 'Mum — monthly help',
    date: mo(3, 26),
    tags: ['family'],
  });
  add({
    type: 'expense',
    amount: sen(150),
    accountId: 'acc_bank',
    categoryId: 'gifts',
    payee: 'Mum — monthly help',
    date: mo(4, 26),
    tags: ['family'],
  });
  add({
    type: 'expense',
    amount: sen(399),
    accountId: 'acc_card',
    categoryId: 'shopping',
    payee: 'ClickCart Online',
    date: mo(4, 11),
    note: 'Noise-cancelling earbuds — 11.11 sale',
    tags: ['sale'],
  });
  add({
    type: 'income',
    amount: sen(55.9),
    accountId: 'acc_card',
    categoryId: 'refunds',
    payee: 'ClickCart Online',
    date: mo(4, 16),
    note: 'Return — wrong size',
  });
  add({
    type: 'expense',
    amount: sen(12),
    accountId: 'acc_bank',
    categoryId: 'fees',
    payee: 'Card annual fee',
    date: mo(1, 2),
  });
  add({
    type: 'expense',
    amount: sen(39.9),
    accountId: 'acc_card',
    categoryId: 'shopping',
    payee: 'Overseas Design Shop',
    currency: 'USD',
    fxRate: 4.45,
    date: mo(3, 12),
    note: 'Icon pack (USD 8.97)',
    tags: ['career'],
  });
  // Last month's big dinner (an anomaly)
  add({
    type: 'expense',
    amount: sen(186),
    accountId: 'acc_card',
    categoryId: 'food',
    payee: 'Ramen Lab',
    date: mo(months - 2, 21),
    note: 'Birthday dinner — paid for the table',
    tags: ['birthday'],
  });

  // Fix the USD transaction amount (stored in USD minor units)
  const usd = txs.find((t) => t.currency === 'USD');
  if (usd) usd.amount = 897;

  // Next dates for recurring
  for (const r of recurring) {
    let next = `${format(start, 'yyyy-MM')}-${String(recDay[r.id]).padStart(2, '0')}`;
    while (next <= today) next = advanceDate(next, r.frequency, r.interval);
    r.nextDate = next;
  }
  // Bills that need confirming should show as due soon: mark this month's phone bill as not yet paid
  for (const id of ['rec_phone', 'rec_internet']) {
    const r = recurring.find((x) => x.id === id)!;
    const thisMonth = `${format(todayD, 'yyyy-MM')}-${String(recDay[id]).padStart(2, '0')}`;
    if (thisMonth <= today) {
      const idx = txs.findIndex((t) => t.recurringId === id && t.date === thisMonth);
      if (idx >= 0) txs.splice(idx, 1);
      r.nextDate = thisMonth;
    }
  }

  // Budgets for every month
  const budgetLimits: Record<string, number> = {
    food: 900,
    groceries: 320,
    transport: 380,
    shopping: 300,
    entertainment: 180,
    bills: 120,
    subscriptions: 60,
    personal: 60,
    health: 150,
  };
  const budgets: Budget[] = [];
  for (let m = 0; m < months; m++) {
    const month = format(addMonths(start, m), 'yyyy-MM');
    for (const [categoryId, limit] of Object.entries(budgetLimits)) {
      budgets.push({
        id: `b_${month}_${categoryId}`,
        categoryId,
        month,
        limit: sen(limit),
        rollover: categoryId === 'groceries',
      });
    }
  }

  // Goals with monthly contributions
  const contrib = (k: number, day: number, rm: number, i: number) => ({
    id: `c_${k}_${i}_${day}`,
    date: mo(k, day),
    amount: sen(rm),
  });
  const goals: Goal[] = [
    {
      id: 'goal_bali',
      name: 'Vacation to Bali',
      icon: 'palmtree',
      color: '#0EA5E9',
      target: sen(4000),
      deadline: iso(addMonths(todayD, 6)),
      accountId: 'acc_savings',
      createdAt: start.getTime(),
      contributions: Array.from({ length: months }, (_, k) => contrib(k, 26, k === 3 ? 250 : 300, 1)).filter(
        (c) => c.date <= today,
      ),
    },
    {
      id: 'goal_emergency',
      name: 'Emergency Fund',
      icon: 'shield',
      color: '#10B981',
      target: sen(10000),
      accountId: 'acc_savings',
      createdAt: start.getTime(),
      contributions: [
        { id: 'c_seed', date: iso(start), amount: sen(4000) },
        ...Array.from({ length: months }, (_, k) => contrib(k, 27, 200, 2)).filter((c) => c.date <= today),
      ],
    },
    {
      id: 'goal_laptop',
      name: 'New Laptop',
      icon: 'laptop',
      color: '#8B5CF6',
      target: sen(5000),
      deadline: iso(addMonths(todayD, 3)),
      createdAt: start.getTime(),
      contributions: [
        { id: 'c_seed2', date: iso(start), amount: sen(1200) },
        ...Array.from({ length: months }, (_, k) => contrib(k, 28, 380, 3)).filter((c) => c.date <= today),
      ],
    },
    {
      id: 'goal_phone',
      name: 'Pay off phone',
      icon: 'smartphone',
      color: '#F59E0B',
      target: sen(600),
      createdAt: start.getTime(),
      completedAt: addMonths(start, 2).getTime(),
      contributions: [contrib(0, 10, 300, 4), contrib(1, 10, 300, 4)],
    },
  ];

  const rules: Rule[] = [
    { id: 'rule_1', field: 'payee', operator: 'contains', value: 'ridenow', categoryId: 'transport' },
    { id: 'rule_2', field: 'payee', operator: 'contains', value: 'freshmart', categoryId: 'groceries' },
    {
      id: 'rule_3',
      field: 'payee',
      operator: 'contains',
      value: 'streamflix',
      categoryId: 'subscriptions',
      tags: ['subscription'],
    },
    { id: 'rule_4', field: 'payee', operator: 'contains', value: 'kopi', categoryId: 'food' },
  ];

  const debts: Debt[] = [
    { id: 'debt_card', name: 'Rewards Card', balance: sen(1240), apr: 18, minPayment: sen(60) },
    { id: 'debt_study', name: 'Education loan', balance: sen(18500), apr: 1, minPayment: sen(200) },
    { id: 'debt_phone', name: 'Phone instalment', balance: sen(1800), apr: 0, minPayment: sen(150) },
  ];
  const assets: Asset[] = [
    { id: 'asset_ut', name: 'Unit trust fund', kind: 'asset', value: sen(3200), updatedAt: today },
    { id: 'asset_gold', name: 'Gold savings account', kind: 'asset', value: sen(1100), updatedAt: today },
  ];
  const splitBills: SplitBill[] = [
    {
      id: 'split_1',
      title: 'Birthday dinner at Ramen Lab',
      date: mo(months - 2, 21),
      total: sen(186),
      paidBy: 'me',
      shares: [
        { person: 'Aisyah', amount: sen(46.5), settled: true },
        { person: 'Wei Ling', amount: sen(46.5), settled: false },
        { person: 'Arjun', amount: sen(46.5), settled: false },
      ],
    },
    {
      id: 'split_2',
      title: 'Penang guesthouse',
      date: mo(2, 17),
      total: sen(380),
      paidBy: 'Wei Ling',
      shares: [{ person: 'me', amount: sen(190), settled: true }],
    },
  ];
  const notifications: AppNotification[] = [
    {
      id: 'welcome',
      kind: 'system',
      title: 'Welcome to Saku 👋',
      body: 'This is demo data so you can explore. Reset it any time in Settings.',
      createdAt: Date.now() - 60000,
      read: false,
      href: '/settings',
    },
  ];

  return {
    ...snap,
    accounts,
    transactions: txs.sort((a, b) => a.date.localeCompare(b.date)),
    budgets,
    goals,
    recurring,
    rules,
    debts,
    assets,
    splitBills,
    notifications,
    challenges: [
      {
        id: 'ch_52',
        kind: '52-week',
        startedAt: iso(start),
        progress: Array.from({ length: Math.min(20, months * 4) }, (_, i) => i + 1),
        active: true,
      },
    ],
  };
}
