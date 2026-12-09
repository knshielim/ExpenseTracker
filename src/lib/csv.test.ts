import { describe, expect, it } from 'vitest';
import {
  detectDateFormat,
  detectDelimiter,
  guessMapping,
  markDuplicates,
  parseCSV,
  parseDateWith,
  rowsToImport,
  toCSV,
} from './csv';
import { tx } from '@/test/factories';

describe('csv', () => {
  it('parses quoted fields, newlines and BOM', () => {
    const rows = parseCSV(
      '﻿date,desc,amount\r\n2025-05-01,"Kopi, Corner",-12.50\n2025-05-02,"Said ""hi""\nthere",3\n\n',
    );
    expect(rows).toEqual([
      ['date', 'desc', 'amount'],
      ['2025-05-01', 'Kopi, Corner', '-12.50'],
      ['2025-05-02', 'Said "hi"\nthere', '3'],
    ]);
  });
  it('detects delimiters and columns', () => {
    expect(detectDelimiter('a;b;c\n1;2;3')).toBe(';');
    expect(detectDelimiter('a\tb\n1\t2')).toBe('\t');
    expect(guessMapping(['Transaction Date', 'Description', 'Debit', 'Credit', 'Memo'])).toEqual([
      'date',
      'payee',
      'debit',
      'credit',
      'note',
    ]);
    expect(guessMapping(['Foo', 'Amount'])).toEqual(['ignore', 'amount']);
  });
  it('detects date formats', () => {
    expect(detectDateFormat(['25/05/2025', '13/04/2025'])).toBe('dd/MM/yyyy');
    expect(detectDateFormat(['2025-05-25'])).toBe('yyyy-MM-dd');
    expect(detectDateFormat(['05/25/2025', '04/13/2025'])).toBe('MM/dd/yyyy');
    expect(parseDateWith('3 May 2025', 'd MMM yyyy')).toBe('2025-05-03');
    expect(parseDateWith('2025-05-03 10:22', 'yyyy-MM-dd')).toBe('2025-05-03');
    expect(parseDateWith('nope', 'yyyy-MM-dd')).toBeNull();
  });
  it('converts rows with signed amounts or debit/credit columns', () => {
    const signed = rowsToImport(
      [
        ['2025-05-01', 'Kopi', '-12.50'],
        ['2025-05-02', 'Salary', '+3850'],
        ['bad', 'x', '1'],
      ],
      ['date', 'payee', 'amount'],
      'yyyy-MM-dd',
    );
    expect(signed[0]).toMatchObject({ amount: 1250, type: 'expense', payee: 'Kopi' });
    expect(signed[1]).toMatchObject({ amount: 385000, type: 'income' });
    expect(signed[2].error).toBe('Unreadable date');
    const dc = rowsToImport(
      [
        ['01/05/2025', 'Rent', '750.00', ''],
        ['02/05/2025', 'Pay', '', '3,850.00'],
      ],
      ['date', 'payee', 'debit', 'credit'],
      'dd/MM/yyyy',
    );
    expect(dc[0]).toMatchObject({ amount: 75000, type: 'expense', date: '2025-05-01' });
    expect(dc[1]).toMatchObject({ amount: 385000, type: 'income' });
  });
  it('flags duplicates against history and within the file', () => {
    const rows = rowsToImport(
      [
        ['2025-05-10', 'Kopi', '-10'],
        ['2025-05-11', 'A', '-5'],
        ['2025-05-11', 'A', '-5'],
      ],
      ['date', 'payee', 'amount'],
      'yyyy-MM-dd',
    );
    const marked = markDuplicates(rows, [tx({ date: '2025-05-10', amount: 1000, payee: 'Kopi' })]);
    expect(marked.map((r) => r.duplicate)).toEqual([true, false, true]);
  });
  it('writes CSV with escaping', () => {
    expect(
      toCSV(
        ['a', 'b'],
        [
          ['x,y', 'say "hi"'],
          [1, null],
        ],
      ),
    ).toBe('a,b\n"x,y","say ""hi"""\n1,');
  });
});
