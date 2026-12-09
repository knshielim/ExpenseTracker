import { describe, expect, it } from 'vitest';
import { evaluate } from './calc';

describe('calculator', () => {
  it('evaluates with precedence and parentheses', () => {
    expect(evaluate('12.5+3*2')).toBe(18.5);
    expect(evaluate('(10+5)/3')).toBe(5);
    expect(evaluate('100 × 0.15')).toBe(15);
    expect(evaluate('-5+10')).toBe(5);
    expect(evaluate('1,200/4')).toBe(300);
    expect(evaluate('0.1+0.2')).toBe(0.3);
  });
  it('rejects bad input', () => {
    expect(evaluate('')).toBeNull();
    expect(evaluate('2+')).toBeNull();
    expect(evaluate('alert(1)')).toBeNull();
    expect(evaluate('5/0')).toBeNull();
    expect(evaluate('(1+2')).toBeNull();
  });
});
