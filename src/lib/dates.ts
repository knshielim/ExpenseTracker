import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  format,
  parseISO,
  startOfWeek,
  isValid,
} from 'date-fns';
import type { ISODate, MonthKey } from './types';

export interface Period {
  start: ISODate;
  end: ISODate; // inclusive
}

export const iso = (d: Date): ISODate => format(d, 'yyyy-MM-dd');
export const fromISO = (s: ISODate): Date => parseISO(s);
export const todayISO = (): ISODate => iso(new Date());

export function isISODate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && isValid(parseISO(s));
}

function clampStartDay(d: number) {
  return Math.min(28, Math.max(1, Math.round(d) || 1));
}

/** Financial month key ("YYYY-MM") for a date when the month starts on `startDay`. */
export function monthKeyOf(date: ISODate, startDay = 1): MonthKey {
  const sd = clampStartDay(startDay);
  const d = parseISO(date);
  const base = d.getDate() >= sd ? d : addMonths(d, -1);
  return format(base, 'yyyy-MM');
}

export function periodOfMonth(key: MonthKey, startDay = 1): Period {
  const sd = clampStartDay(startDay);
  const [y, m] = key.split('-').map(Number);
  const start = new Date(y, m - 1, sd);
  const end = addDays(addMonths(start, 1), -1);
  return { start: iso(start), end: iso(end) };
}

export function currentMonthKey(startDay = 1, today = todayISO()): MonthKey {
  return monthKeyOf(today, startDay);
}

export function shiftMonth(key: MonthKey, n: number): MonthKey {
  const [y, m] = key.split('-').map(Number);
  return format(addMonths(new Date(y, m - 1, 1), n), 'yyyy-MM');
}

export function monthsBetween(a: MonthKey, b: MonthKey): number {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return (yb - ya) * 12 + (mb - ma);
}

export function inPeriod(date: ISODate, p: Period): boolean {
  return date >= p.start && date <= p.end;
}

export function daysInPeriod(p: Period): number {
  return differenceInCalendarDays(parseISO(p.end), parseISO(p.start)) + 1;
}

/** 1-based day index of `date` within the period, clamped to its length */
export function dayOfPeriod(p: Period, date = todayISO()): number {
  const n = differenceInCalendarDays(parseISO(date), parseISO(p.start)) + 1;
  return Math.max(0, Math.min(daysInPeriod(p), n));
}

export function eachDay(p: Period): ISODate[] {
  const out: ISODate[] = [];
  let d = parseISO(p.start);
  const end = parseISO(p.end);
  while (d <= end) {
    out.push(iso(d));
    d = addDays(d, 1);
  }
  return out;
}

export function addDaysISO(date: ISODate, n: number): ISODate {
  return iso(addDays(parseISO(date), n));
}

export function diffDays(a: ISODate, b: ISODate): number {
  return differenceInCalendarDays(parseISO(b), parseISO(a));
}

export function weekStart(date: ISODate, weekStartsOn: 0 | 1 = 1): ISODate {
  return iso(startOfWeek(parseISO(date), { weekStartsOn }));
}

export function formatDate(date: ISODate, pattern = 'd MMM yyyy'): string {
  return format(parseISO(date), pattern);
}

export function monthLabel(key: MonthKey, pattern = 'MMMM yyyy'): string {
  const [y, m] = key.split('-').map(Number);
  return format(new Date(y, m - 1, 1), pattern);
}

/** "Today", "Yesterday", or a friendly date */
export function relativeDay(date: ISODate, today = todayISO()): string {
  const d = diffDays(date, today);
  if (d === 0) return 'Today';
  if (d === 1) return 'Yesterday';
  if (d === -1) return 'Tomorrow';
  if (d > 1 && d < 7) return format(parseISO(date), 'EEEE');
  return formatDate(date, date.slice(0, 4) === today.slice(0, 4) ? 'EEE, d MMM' : 'd MMM yyyy');
}

export function greeting(hour = new Date().getHours()): string {
  if (hour < 5) return 'Up late';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}
