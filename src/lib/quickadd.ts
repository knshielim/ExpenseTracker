import { addDays, format, parseISO, subDays, isValid } from 'date-fns';
import type { Account, Category, ISODate, Rule, Transaction, TxType } from './types';
import { parseAmount, CURRENCIES } from './money';
import { applyRules } from './finance/rules';

/** Keyword → category id. Order matters a little: more specific first. */
export const CATEGORY_KEYWORDS: Record<string, string[]> = {
  groceries: [
    'grocery',
    'groceries',
    'supermarket',
    'market',
    'pasar',
    'mart',
    'tesco',
    'aeon',
    'lotus',
    'mydin',
    'freshmart',
  ],
  food: [
    'coffee',
    'kopi',
    'tea',
    'teh',
    'lunch',
    'dinner',
    'breakfast',
    'brunch',
    'food',
    'meal',
    'mamak',
    'nasi',
    'mee',
    'roti',
    'cafe',
    'restaurant',
    'snack',
    'boba',
    'bubble',
    'pizza',
    'burger',
    'ramen',
    'sushi',
    'delivery',
    'starbucks',
    'mcd',
    'kfc',
    'eat',
    'drinks',
    'dessert',
  ],
  transport: [
    'grab',
    'taxi',
    'uber',
    'ride',
    'bus',
    'lrt',
    'mrt',
    'train',
    'petrol',
    'fuel',
    'parking',
    'toll',
    'transit',
    'ridenow',
    'commute',
  ],
  shopping: [
    'shopee',
    'lazada',
    'clothes',
    'shirt',
    'shoes',
    'shopping',
    'mall',
    'online',
    'gadget',
    'headphones',
    'earbuds',
  ],
  entertainment: [
    'movie',
    'cinema',
    'concert',
    'game',
    'games',
    'karaoke',
    'bowling',
    'netflix',
    'spotify',
    'steam',
    'show',
    'ticket',
  ],
  bills: [
    'bill',
    'electric',
    'electricity',
    'water',
    'internet',
    'wifi',
    'phone',
    'mobile',
    'utilities',
    'tnb',
    'unifi',
  ],
  subscriptions: ['subscription', 'membership', 'premium', 'plan'],
  housing: ['rent', 'room', 'house', 'mortgage', 'landlord'],
  health: ['clinic', 'klinik', 'doctor', 'pharmacy', 'medicine', 'gym', 'dental', 'hospital', 'vitamins'],
  education: ['book', 'books', 'course', 'tuition', 'class', 'udemy', 'exam', 'stationery', 'fees'],
  personal: ['haircut', 'barber', 'salon', 'skincare', 'cosmetics', 'spa'],
  travel: ['flight', 'hotel', 'airbnb', 'trip', 'travel', 'hostel', 'airasia'],
  gifts: ['gift', 'present', 'donation', 'charity', 'zakat', 'angpow', 'duit raya'],
  salary: ['salary', 'payroll', 'paycheck', 'gaji'],
  allowance: ['allowance', 'pocket money', 'ptptn'],
  freelance: ['freelance', 'gig', 'commission', 'client'],
  refunds: ['refund', 'cashback', 'reimburse', 'reimbursement'],
};

const INCOME_WORDS = [
  'salary',
  'income',
  'received',
  'paid me',
  'got paid',
  'refund',
  'allowance',
  'freelance',
  'cashback',
  'bonus',
  'gaji',
];
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export interface QuickAddResult {
  type: TxType;
  amount: number | null;
  currency: string;
  date: ISODate;
  categoryId: string | null;
  payee: string;
  tags: string[];
  accountId: string | null;
  /** human-readable pieces we recognised, for the preview */
  recognised: string[];
}

export interface QuickAddContext {
  today: ISODate;
  base: string;
  accounts: Account[];
  categories: Category[];
  rules: Rule[];
  history: Transaction[];
}

const titleCase = (s: string) => s.replace(/\b\p{L}/gu, (c) => c.toUpperCase());

export function guessCategory(text: string, type: TxType = 'expense'): string | null {
  const lower = ` ${text.toLowerCase()} `;
  for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS)) {
    const isIncomeCat = ['salary', 'allowance', 'freelance', 'refunds'].includes(cat);
    if ((type === 'income') !== isIncomeCat) continue;
    if (words.some((w) => new RegExp(`[^\\p{L}]${w}[^\\p{L}]`, 'u').test(lower))) return cat;
  }
  return null;
}

function parseDateWords(
  words: string[],
  today: ISODate,
): { date: ISODate; used: Set<number>; label?: string } {
  const t = parseISO(today);
  const used = new Set<number>();
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w === 'today') return { date: today, used: new Set([i]), label: 'today' };
    if (w === 'yesterday' || w === 'ytd')
      return { date: format(subDays(t, 1), 'yyyy-MM-dd'), used: new Set([i]), label: 'yesterday' };
    if (w === 'tomorrow')
      return { date: format(addDays(t, 1), 'yyyy-MM-dd'), used: new Set([i]), label: 'tomorrow' };
    if (/^\d{4}-\d{2}-\d{2}$/.test(w) && isValid(parseISO(w)))
      return { date: w, used: new Set([i]), label: w };
    // "3 days ago"
    if (/^\d+$/.test(w) && words[i + 1]?.startsWith('day') && words[i + 2] === 'ago') {
      return {
        date: format(subDays(t, Number(w)), 'yyyy-MM-dd'),
        used: new Set([i, i + 1, i + 2]),
        label: `${w} days ago`,
      };
    }
    // weekday names → most recent past occurrence ("last friday" or "friday")
    const wd = WEEKDAYS.findIndex((d) => d === w || d.slice(0, 3) === w);
    if (wd >= 0 && w.length >= 3) {
      let diff = (t.getDay() - wd + 7) % 7;
      if (diff === 0) diff = 7;
      const idx = new Set([i]);
      if (words[i - 1] === 'last') idx.add(i - 1);
      if (words[i - 1] === 'on') idx.add(i - 1);
      return { date: format(subDays(t, diff), 'yyyy-MM-dd'), used: idx, label: WEEKDAYS[wd] };
    }
    // "12/5" or "12/05/2025" (day/month — Malaysian convention)
    const dm = w.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
    if (dm) {
      const y = dm[3] ? (dm[3].length === 2 ? 2000 + Number(dm[3]) : Number(dm[3])) : t.getFullYear();
      const d = new Date(y, Number(dm[2]) - 1, Number(dm[1]));
      if (isValid(d)) return { date: format(d, 'yyyy-MM-dd'), used: new Set([i]), label: format(d, 'd MMM') };
    }
    // "12 may" / "may 12"
    const mi = MONTHS.indexOf(w.slice(0, 3));
    if (
      mi >= 0 &&
      w.length >= 3 &&
      (/^\d{1,2}$/.test(words[i - 1] ?? '') || /^\d{1,2}$/.test(words[i + 1] ?? ''))
    ) {
      const before = /^\d{1,2}$/.test(words[i - 1] ?? '');
      const day = Number(before ? words[i - 1] : words[i + 1]);
      const d = new Date(t.getFullYear(), mi, day);
      if (isValid(d) && day >= 1 && day <= 31) {
        return {
          date: format(d, 'yyyy-MM-dd'),
          used: new Set([i, before ? i - 1 : i + 1]),
          label: format(d, 'd MMM'),
        };
      }
    }
  }
  return { date: today, used };
}

export function parseQuickAdd(input: string, ctx: QuickAddContext): QuickAddResult {
  const recognised: string[] = [];
  let text = input.trim();
  let type: TxType = 'expense';
  if (text.startsWith('+')) {
    type = 'income';
    text = text.slice(1);
  }
  const tags = Array.from(text.matchAll(/#([\p{L}\d_-]+)/gu)).map((m) => m[1].toLowerCase());
  text = text.replace(/#[\p{L}\d_-]+/gu, ' ');

  // currency codes / symbols
  let currency = ctx.base;
  const codeMatch = text.match(new RegExp(`\\b(${CURRENCIES.map((c) => c.code).join('|')})\\b`, 'i'));
  if (codeMatch) {
    currency = codeMatch[1].toUpperCase();
    text = text.replace(codeMatch[0], ' ');
  } else if (/\$\s?\d/.test(text) && ctx.base !== 'USD' && ctx.base !== 'MYR') {
    currency = 'USD';
  }

  // amount: first number-like token (allow RM12.50, $5, 1,200.00)
  let amount: number | null = null;
  const amtMatch = text.match(
    /(?:rm|\$|€|£|¥)?\s?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?![\d/])\s?(k)?/i,
  );
  if (amtMatch && !/^\d{1,2}\/\d/.test(text.slice(amtMatch.index ?? 0).trim())) {
    const raw = parseAmount(amtMatch[1], currency);
    if (raw !== null) amount = amtMatch[2] ? raw * 1000 : raw;
    text = text.replace(amtMatch[0], ' ');
  }

  let words = text
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[.,!?]+$/, ''))
    .filter(Boolean);

  if (type === 'expense' && INCOME_WORDS.some((w) => ` ${words.join(' ')} `.includes(` ${w} `)))
    type = 'income';

  const { date, used, label } = parseDateWords(words, ctx.today);
  if (label) recognised.push(`📅 ${label}`);
  words = words.filter((_, i) => !used.has(i));

  // account: "cash", "card", or an account's name
  let accountId: string | null = null;
  for (const a of ctx.accounts) {
    const name = a.name.toLowerCase();
    const typeWord = a.type === 'credit' ? 'card' : a.type === 'ewallet' ? 'wallet' : a.type;
    const idx = words.findIndex((w) => w === typeWord || (name.split(' ').includes(w) && w.length > 3));
    if (idx >= 0 && !a.archived) {
      accountId = a.id;
      words.splice(idx, 1);
      if (words[idx - 1] === 'with' || words[idx - 1] === 'via' || words[idx - 1] === 'by')
        words.splice(idx - 1, 1);
      recognised.push(`💳 ${a.name}`);
      break;
    }
  }
  words = words.filter(
    (w) => !['on', 'at', 'for', 'from', 'spent', 'paid', 'bought', 'got', 'a', 'the', 'rm'].includes(w),
  );

  // category: rules → history (same payee) → keyword → category name
  const fullText = words.join(' ');
  let categoryId: string | null = null;
  const rule = applyRules(ctx.rules, { payee: fullText, note: fullText });
  if (rule) categoryId = rule.categoryId;
  const keywordWords = new Set<string>();
  if (!categoryId) {
    const hist = [...ctx.history]
      .reverse()
      .find(
        (t) =>
          t.payee && !t.deletedAt && words.some((w) => w.length > 2 && t.payee!.toLowerCase().includes(w)),
      );
    if (hist && hist.type === type) categoryId = hist.categoryId;
  }
  if (!categoryId) categoryId = guessCategory(fullText, type);
  if (!categoryId) {
    const c = ctx.categories.find(
      (c) => c.type === type && words.some((w) => w.length > 3 && c.name.toLowerCase().includes(w)),
    );
    if (c) categoryId = c.id;
  }
  if (categoryId) {
    for (const w of words) if ((CATEGORY_KEYWORDS[categoryId] ?? []).includes(w)) keywordWords.add(w);
    const cat = ctx.categories.find((c) => c.id === categoryId);
    if (cat) recognised.push(`🏷️ ${cat.name}`);
  }

  // payee: known payee from history if any word matches; else remaining non-keyword words
  const nonKeyword = words.filter((w) => !keywordWords.has(w));
  const known = ctx.history.find(
    (t) => t.payee && nonKeyword.some((w) => w.length > 2 && t.payee!.toLowerCase().split(/\s+/).includes(w)),
  );
  const payee =
    known?.payee ??
    titleCase((nonKeyword.length ? nonKeyword : words.length > 1 ? words.slice(1) : words).join(' '));
  if (tags.length) recognised.push(tags.map((t) => `#${t}`).join(' '));
  if (currency !== ctx.base) recognised.push(`💱 ${currency}`);

  return { type, amount, currency, date, categoryId, payee, tags, accountId, recognised };
}
