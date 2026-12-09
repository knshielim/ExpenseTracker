import { describe, expect, it } from 'vitest';
import {
  dayOfPeriod,
  daysInPeriod,
  eachDay,
  greeting,
  monthKeyOf,
  monthsBetween,
  periodOfMonth,
  relativeDay,
  shiftMonth,
  isISODate,
} from './dates';

describe('dates', () => {
  it('computes calendar months', () => {
    expect(monthKeyOf('2025-05-22')).toBe('2025-05');
    expect(periodOfMonth('2025-02')).toEqual({ start: '2025-02-01', end: '2025-02-28' });
    expect(periodOfMonth('2024-02')).toEqual({ start: '2024-02-01', end: '2024-02-29' });
  });
  it('supports custom month start days (paid on the 25th)', () => {
    expect(monthKeyOf('2025-05-24', 25)).toBe('2025-04');
    expect(monthKeyOf('2025-05-25', 25)).toBe('2025-05');
    expect(periodOfMonth('2025-12', 25)).toEqual({ start: '2025-12-25', end: '2026-01-24' });
    expect(monthKeyOf('2025-01-10', 31)).toBe('2024-12'); // clamped to 28
  });
  it('shifts and diffs months across years', () => {
    expect(shiftMonth('2025-01', -1)).toBe('2024-12');
    expect(shiftMonth('2025-11', 3)).toBe('2026-02');
    expect(monthsBetween('2024-11', '2025-02')).toBe(3);
  });
  it('measures periods', () => {
    const p = periodOfMonth('2025-05');
    expect(daysInPeriod(p)).toBe(31);
    expect(dayOfPeriod(p, '2025-05-10')).toBe(10);
    expect(dayOfPeriod(p, '2025-06-10')).toBe(31);
    expect(eachDay({ start: '2025-05-30', end: '2025-06-02' })).toEqual([
      '2025-05-30',
      '2025-05-31',
      '2025-06-01',
      '2025-06-02',
    ]);
  });
  it('describes days relatively', () => {
    expect(relativeDay('2025-05-22', '2025-05-22')).toBe('Today');
    expect(relativeDay('2025-05-21', '2025-05-22')).toBe('Yesterday');
    expect(relativeDay('2025-05-23', '2025-05-22')).toBe('Tomorrow');
    expect(relativeDay('2025-05-19', '2025-05-22')).toBe('Monday');
    expect(relativeDay('2025-01-02', '2025-05-22')).toBe('Thu, 2 Jan');
    expect(relativeDay('2024-01-02', '2025-05-22')).toBe('2 Jan 2024');
  });
  it('greets by time of day and validates dates', () => {
    expect(greeting(8)).toBe('Good morning');
    expect(greeting(14)).toBe('Good afternoon');
    expect(greeting(20)).toBe('Good evening');
    expect(greeting(2)).toBe('Up late');
    expect(isISODate('2025-02-30')).toBe(false);
    expect(isISODate('2025-02-28')).toBe(true);
  });
});
