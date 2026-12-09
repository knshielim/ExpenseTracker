import { format, isValid, parse } from 'date-fns';
import type { ISODate, Transaction } from './types';
import { parseAmount } from './money';

export function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim()) ?? '';
  const counts = [',', ';', '\t', '|'].map((d) => ({ d, n: splitLine(firstLine, d).length }));
  counts.sort((a, b) => b.n - a.n);
  return counts[0].n > 1 ? counts[0].d : ',';
}

function splitLine(line: string, delim: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === delim) {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out;
}

/** RFC-4180-ish CSV parser supporting quoted fields with embedded delimiters, quotes and newlines. */
export function parseCSV(text: string, delimiter = detectDelimiter(text)): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let q = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"' && src[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
      continue;
    }
    if (c === '"') q = true;
    else if (c === delimiter) {
      row.push(cur);
      cur = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cur);
      if (row.some((x) => x.trim() !== '')) rows.push(row.map((x) => x.trim()));
      row = [];
      cur = '';
    } else cur += c;
  }
  row.push(cur);
  if (row.some((x) => x.trim() !== '')) rows.push(row.map((x) => x.trim()));
  return rows;
}

export type CsvField =
  | 'date'
  | 'amount'
  | 'debit'
  | 'credit'
  | 'payee'
  | 'category'
  | 'note'
  | 'type'
  | 'ignore';

const HEADER_HINTS: Record<Exclude<CsvField, 'ignore'>, RegExp> = {
  date: /date|time|posted|tarikh/i,
  amount: /^amount|^amt|value|jumlah|sum/i,
  debit: /debit|withdraw|out|spent|money out/i,
  credit: /credit|deposit|in$|money in|received/i,
  payee: /payee|merchant|description|desc|name|details|narration|vendor/i,
  category: /category|kategori|type of/i,
  note: /note|memo|remark|reference|comment/i,
  type: /^type$|direction|dr\/cr/i,
};

export function guessMapping(headers: string[]): CsvField[] {
  const used = new Set<CsvField>();
  return headers.map((h) => {
    for (const [field, re] of Object.entries(HEADER_HINTS) as [CsvField, RegExp][]) {
      if (!used.has(field) && re.test(h)) {
        used.add(field);
        return field;
      }
    }
    return 'ignore';
  });
}

export const DATE_FORMATS = [
  'yyyy-MM-dd',
  'dd/MM/yyyy',
  'MM/dd/yyyy',
  'dd-MM-yyyy',
  'dd.MM.yyyy',
  'd MMM yyyy',
  'dd/MM/yy',
  'yyyy/MM/dd',
];

export function parseDateWith(value: string, fmt: string): ISODate | null {
  const v = value.trim().split(/[ T](?=\d{1,2}:)/)[0];
  const d = parse(v, fmt, new Date(2000, 0, 1));
  if (!isValid(d) || d.getFullYear() < 1970 || d.getFullYear() > 2100) return null;
  return format(d, 'yyyy-MM-dd');
}

/** Pick the date format that parses the most samples (ties prefer day-first, the Malaysian convention). */
export function detectDateFormat(samples: string[]): string {
  let best = DATE_FORMATS[0];
  let bestScore = -1;
  for (const f of DATE_FORMATS) {
    const score = samples.filter((s) => parseDateWith(s, f) !== null).length;
    if (score > bestScore) {
      best = f;
      bestScore = score;
    }
  }
  return best;
}

export interface ImportRow {
  index: number;
  date: ISODate | null;
  amount: number | null;
  type: 'expense' | 'income';
  payee: string;
  category: string;
  note: string;
  error?: string;
  duplicate?: boolean;
}

export function rowsToImport(
  rows: string[][],
  mapping: CsvField[],
  dateFormat: string,
  currency = 'MYR',
): ImportRow[] {
  const col = (f: CsvField) => mapping.indexOf(f);
  return rows.map((r, index) => {
    const get = (f: CsvField) => (col(f) >= 0 ? (r[col(f)] ?? '').trim() : '');
    const date = get('date') ? parseDateWith(get('date'), dateFormat) : null;
    let amount: number | null = null;
    let type: 'expense' | 'income' = 'expense';
    if (col('amount') >= 0) {
      const raw = get('amount');
      const a = parseAmount(raw, currency);
      if (a !== null) {
        const negative = /^\s*-|\(.*\)|dr\b/i.test(raw) || a < 0;
        amount = Math.abs(a);
        type = negative ? 'expense' : 'income';
        const t = get('type').toLowerCase();
        if (t) type = /cr|credit|income|in/.test(t) && !/debit/.test(t) ? 'income' : 'expense';
        else if (col('debit') < 0 && col('credit') < 0 && !/^\s*[-+]/.test(raw) && !negative) {
          // unsigned single-column amounts are most often expenses
          type = 'expense';
        }
      }
    } else {
      const d = parseAmount(get('debit'), currency);
      const c = parseAmount(get('credit'), currency);
      if (d) {
        amount = Math.abs(d);
        type = 'expense';
      } else if (c) {
        amount = Math.abs(c);
        type = 'income';
      }
    }
    const error = !date ? 'Unreadable date' : amount === null || amount === 0 ? 'Missing amount' : undefined;
    return {
      index,
      date,
      amount,
      type,
      payee: get('payee'),
      category: get('category'),
      note: get('note'),
      error,
    };
  });
}

/** Mark rows that already exist (same date, amount and similar payee) or repeat within the file. */
export function markDuplicates(rows: ImportRow[], existing: Transaction[]): ImportRow[] {
  const key = (date: string, amount: number, payee = '') =>
    `${date}|${amount}|${payee.toLowerCase().replace(/\s+/g, '').slice(0, 12)}`;
  const seen = new Set(existing.filter((t) => !t.deletedAt).map((t) => key(t.date, t.amount, t.payee)));
  return rows.map((r) => {
    if (!r.date || r.amount === null) return r;
    const k = key(r.date, r.amount, r.payee);
    const duplicate = seen.has(k);
    seen.add(k);
    return { ...r, duplicate };
  });
}

function esc(v: unknown): string {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(headers: string[], rows: unknown[][]): string {
  return [headers, ...rows].map((r) => r.map(esc).join(',')).join('\n');
}
