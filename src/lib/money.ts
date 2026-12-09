import type { Minor } from './types';

export interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
  decimals: number;
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', decimals: 2 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', decimals: 2 },
  { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2 },
  { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2 },
  { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2 },
  { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', decimals: 0 },
  { code: 'THB', symbol: '฿', name: 'Thai Baht', decimals: 2 },
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', decimals: 2 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', decimals: 0 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', decimals: 2 },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', decimals: 2 },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', decimals: 2 },
];

export function currencyInfo(code: string): CurrencyInfo {
  return CURRENCIES.find((c) => c.code === code) ?? { code, symbol: code, name: code, decimals: 2 };
}

export function factor(code: string) {
  return 10 ** currencyInfo(code).decimals;
}

/** Convert a major-unit number (e.g. 12.5) to integer minor units, rounding half away from zero. */
export function toMinor(major: number, code = 'MYR'): Minor {
  const f = factor(code);
  const v = Math.round(Math.abs(major) * f + 1e-9) * Math.sign(major);
  return v === 0 ? 0 : v;
}

export function toMajor(minor: Minor, code = 'MYR'): number {
  return minor / factor(code);
}

/** Parse a user-typed amount like "1,234.50", "RM 12", "12,5" → minor units, or null. */
export function parseAmount(input: string, code = 'MYR'): Minor | null {
  let s = input.trim().replace(/[^\d.,-]/g, '');
  if (!s || s === '-' || s === '.') return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > lastDot) {
    // "1.234,50" or "12,5" → comma is the decimal separator if followed by 1–2 digits
    const decimals = s.length - lastComma - 1;
    if (decimals > 0 && decimals <= 2) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else {
    s = s.replace(/,/g, '');
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return toMinor(n, code);
}

/** Multiply minor units by a float rate safely (fx, percentages). */
export function mulRate(minor: Minor, rate: number): Minor {
  return Math.round(minor * rate);
}

/** Split an amount into n parts that sum exactly to the original (largest remainder). */
export function allocate(total: Minor, weights: number[]): Minor[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum === 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const floored = raw.map((r) => Math.floor(r));
  let remainder = total - floored.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac);
  for (const { i } of order) {
    if (remainder <= 0) break;
    floored[i] += 1;
    remainder -= 1;
  }
  return floored;
}

export function sum(values: Minor[]): Minor {
  return values.reduce((a, b) => a + b, 0);
}

const fmtCache = new Map<string, Intl.NumberFormat>();
function nf(locale: string, code: string, opts: Intl.NumberFormatOptions) {
  const key = `${locale}|${code}|${JSON.stringify(opts)}`;
  let f = fmtCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, opts);
    fmtCache.set(key, f);
  }
  return f;
}

export interface FormatOptions {
  locale?: string;
  compact?: boolean;
  sign?: boolean;
  /** drop decimals for round numbers */
  trim?: boolean;
}

/** Format minor units with the currency's symbol, e.g. 123456 → "RM 1,234.56". */
export function formatMoney(minor: Minor, code = 'MYR', opts: FormatOptions = {}): string {
  const info = currencyInfo(code);
  const major = minor / 10 ** info.decimals;
  const abs = Math.abs(major);
  const locale = opts.locale ?? 'en-MY';
  let digits: string;
  if (opts.compact && abs >= 10000) {
    digits = nf(locale, code, { notation: 'compact', maximumFractionDigits: 1 }).format(abs);
  } else {
    const trim = opts.trim && Number.isInteger(abs);
    digits = nf(locale, code, {
      minimumFractionDigits: trim ? 0 : info.decimals,
      maximumFractionDigits: trim ? 0 : info.decimals,
    }).format(abs);
  }
  const sign = major < 0 ? '−' : opts.sign && major > 0 ? '+' : '';
  return `${sign}${info.symbol}${digits}`;
}

export function formatPercent(value: number, digits = 1, sign = false): string {
  const s = `${Math.abs(value).toFixed(digits).replace(/\.0+$/, '')}%`;
  if (value < 0) return `−${s}`;
  return sign && value > 0 ? `+${s}` : s;
}

/** Percentage change from prev to cur; null when prev is 0 */
export function pctChange(cur: number, prev: number): number | null {
  if (prev === 0) return null;
  return ((cur - prev) / Math.abs(prev)) * 100;
}
