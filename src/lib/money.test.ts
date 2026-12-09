import { describe, expect, it } from 'vitest';
import {
  allocate,
  formatMoney,
  formatPercent,
  mulRate,
  parseAmount,
  pctChange,
  toMajor,
  toMinor,
} from './money';

describe('money', () => {
  it('converts major ↔ minor without float drift', () => {
    expect(toMinor(0.1 + 0.2)).toBe(30);
    expect(toMinor(19.99)).toBe(1999);
    expect(toMinor(1.005)).toBe(101);
    expect(toMinor(-12.345)).toBe(-1235);
    expect(toMinor(1000, 'JPY')).toBe(1000);
    expect(toMajor(1999)).toBe(19.99);
  });
  it('parses user input in many shapes', () => {
    expect(parseAmount('12.50')).toBe(1250);
    expect(parseAmount('RM 1,234.56')).toBe(123456);
    expect(parseAmount('12,5')).toBe(1250);
    expect(parseAmount('1.234,50')).toBe(123450);
    expect(parseAmount('1,000')).toBe(100000);
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
  });
  it('formats with currency symbols', () => {
    expect(formatMoney(123456)).toBe('RM1,234.56');
    expect(formatMoney(-500)).toBe('−RM5.00');
    expect(formatMoney(500, 'MYR', { sign: true })).toBe('+RM5.00');
    expect(formatMoney(10000, 'MYR', { trim: true })).toBe('RM100');
    expect(formatMoney(2500000, 'MYR', { compact: true })).toBe('RM25K');
    expect(formatMoney(1500, 'JPY')).toBe('¥1,500');
  });
  it('allocates exactly', () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(1000, [1, 3])).toEqual([250, 750]);
    expect(allocate(5, [0, 0])).toEqual([0, 0]);
    const parts = allocate(9999, [3, 7, 11]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(9999);
  });
  it('handles rates and percentages', () => {
    expect(mulRate(1000, 4.45)).toBe(4450);
    expect(pctChange(110, 100)).toBeCloseTo(10);
    expect(pctChange(5, 0)).toBeNull();
    expect(formatPercent(7.25)).toBe('7.3%');
    expect(formatPercent(-3, 0)).toBe('−3%');
    expect(formatPercent(5, 0, true)).toBe('+5%');
  });
});
