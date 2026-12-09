import { describe, expect, it } from 'vitest';
import { generateDemoData } from '@/data/demo';
import { buildContext } from '../insights';
import { answer, parseQuery, summaryForLLM } from './index';
import { emptySnapshot } from '@/store/data';

const today = '2025-05-22';
const ctx = buildContext(generateDemoData({ today }), today);

describe('assistant parser', () => {
  it.each([
    ['How much did I spend on food last month?', 'spend'],
    ["What's my biggest expense category?", 'biggest-category'],
    ['Can I afford RM400 headphones?', 'afford'],
    ['Compare March and April', 'compare'],
    ['How are my budgets?', 'budget'],
    ['How are my goals going', 'goals'],
    ["What's my balance", 'balance'],
    ["What's my savings rate?", 'savings-rate'],
    ['show my subscriptions', 'subscriptions'],
    ['Will I have money left at the end of the month?', 'forecast'],
    ['how much did I earn this month', 'income'],
    ['where do I spend the most money at which shop', 'top-merchants'],
    ['hello', 'greeting'],
    ['what can you do', 'help'],
    ['what is the meaning of life', 'unknown'],
    ['my health score', 'health'],
  ])('%s → %s', (q, intent) => {
    expect(parseQuery(q, ctx).intent).toBe(intent);
  });

  it('extracts entities', () => {
    const p = parseQuery('How much did I spend on food last month?', ctx);
    expect(p.categoryId).toBe('food');
    expect(p.periods[0]).toMatchObject({
      label: 'last month',
      period: { start: '2025-04-01', end: '2025-04-30' },
    });
    expect(parseQuery('Can I afford RM400 headphones?', ctx).amount).toBe(40000);
    const c = parseQuery('Compare March and April', ctx);
    expect(c.periods.map((x) => x.label)).toEqual(['March', 'April']);
    expect(parseQuery('spent on transport in the last 7 days', ctx).periods[0].period.start).toBe(
      '2025-05-16',
    );
    expect(parseQuery('spending in december', ctx).periods[0].period.start).toBe('2024-12-01');
  });
});

describe('assistant answers', () => {
  it('answers every intent with text and follow-ups', () => {
    for (const q of [
      'How much did I spend on food last month?',
      'How much did I spend this month',
      "What's my biggest expense category?",
      'Can I afford RM400 headphones?',
      'Can I afford RM40000 car?',
      'can i afford it',
      'Compare March and April',
      'compare food in march and april',
      'How are my budgets?',
      'my goals',
      'balance',
      'savings rate',
      'subscriptions',
      'forecast',
      'income this month',
      'top merchants',
      'hi',
      'help',
      '???',
      'health score',
    ]) {
      const a = answer(q, ctx);
      expect(a.text.length).toBeGreaterThan(10);
      expect(a.followUps.length).toBeGreaterThan(0);
    }
    expect(answer('Can I afford RM400 headphones?', ctx).text).toMatch(/Yes|Not|Probably/);
    expect(answer("What's my biggest expense category?", ctx).chart?.kind).toBe('pie');
  });
  it('handles empty data gracefully', () => {
    const empty = buildContext(emptySnapshot(), today);
    expect(answer('How much did I spend?', empty).text).toMatch(/don't see any transactions/);
  });
  it('summarises for an LLM without notes unless opted in', () => {
    const s = summaryForLLM(ctx);
    expect(s).toMatch(/income/);
    expect(s).not.toMatch(/Recent transaction notes/);
  });
});
