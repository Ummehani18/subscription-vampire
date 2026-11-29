import { describe, expect, it } from 'vitest';
import { ACCEPT_ATTRIBUTE, detectFormat } from '../src/core/importFormats';
import { cellToText, pickStatementSheet, rowsToCsv, rowsToText } from '../src/core/tableToCsv';
import { parseStatement } from '../src/core/parseStatement';

describe('detectFormat', () => {
  it.each([
    ['statement.csv', 'csv'],
    ['STATEMENT.CSV', 'csv'],
    ['  hdfc.may.2026 (1).xlsx  ', 'xlsx'],
    ['Statement.XLSX', 'xlsx'],
    ['old.xls', 'xls'],
    ['statement.pdf', 'pdf'],
    ['Statement.PDF', 'pdf'],
  ] as const)('%s is %s', (name, format) => {
    expect(detectFormat(name)).toBe(format);
  });

  it.each(['notes.txt', 'archive.zip', 'macro.xlsm', 'sheet.xlsb', 'statement.csv.exe', 'image.png', 'noextension', '', '.', 'a.docx'])(
    'rejects %j',
    (name) => {
      expect(detectFormat(name)).toBeNull();
    },
  );

  it('the file picker offers csv, xlsx and pdf, and never .xls', () => {
    expect(ACCEPT_ATTRIBUTE.split(',')).toEqual(expect.arrayContaining(['.csv', '.xlsx', '.pdf']));
    expect(ACCEPT_ATTRIBUTE.split(',')).not.toContain('.xls');
  });
});

describe('cellToText', () => {
  it('turns dates into UTC YYYY-MM-DD, whatever the local time zone', () => {
    expect(cellToText(new Date(Date.UTC(2026, 4, 5)))).toBe('2026-05-05');
    expect(cellToText(new Date(Date.UTC(2026, 11, 31, 23, 59)))).toBe('2026-12-31');
    expect(cellToText(new Date('invalid'))).toBe('');
  });

  it('handles numbers, text, blanks and booleans', () => {
    expect(cellToText(649)).toBe('649');
    expect(cellToText(1276.5)).toBe('1276.5');
    expect(cellToText(0.0000001)).toBe('0.00');
    expect(cellToText(Number.NaN)).toBe('');
    expect(cellToText('  NETFLIX  ')).toBe('NETFLIX');
    expect(cellToText(null)).toBe('');
    expect(cellToText(undefined)).toBe('');
    expect(cellToText(true)).toBe('TRUE');
  });
});

describe('sheet to CSV', () => {
  it('drops blank rows', () => {
    expect(rowsToText([['a', 'b'], [null, ''], ['c', null]])).toEqual([['a', 'b'], ['c', '']]);
  });

  it('prefers the sheet that has a statement header, else the longest', () => {
    const notes = [['Notes'], ['x'], ['y'], ['z']];
    const statement = [['Date', 'Narration', 'Debit'], ['05/05/26', 'NETFLIX', 649]];
    expect(pickStatementSheet([notes, statement])).toEqual([['Date', 'Narration', 'Debit'], ['05/05/26', 'NETFLIX', '649']]);
    expect(pickStatementSheet([[['a']], notes])).toEqual([['Notes'], ['x'], ['y'], ['z']]);
    expect(pickStatementSheet([[], [[null, '']]])).toBeNull();
    expect(pickStatementSheet([])).toBeNull();
  });

  it('writes CSV that the existing parser reads back, including commas and quotes in narrations', () => {
    const csv = rowsToCsv([
      ['Date', 'Narration', 'Withdrawal Amt.', 'Deposit Amt.'],
      ['05/05/26', 'ACME, "BEST" STORE', '649.00', ''],
    ]);
    const parsed = parseStatement(csv);
    expect(parsed.needsMapping).toBe(false);
    expect(parsed.transactions).toEqual([
      { date: '2026-05-05', narration: 'ACME, "BEST" STORE', amount: 64900, direction: 'debit' },
    ]);
  });
});
