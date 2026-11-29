import { describe, expect, it } from 'vitest';
import { parseStatement } from '../src/core/parseStatement';
import { pdfPagesToTable, type PdfTextItem } from '../src/core/pdfTable';
import { rowsToCsv } from '../src/core/tableToCsv';

/** A piece of text whose width follows a 4-unit-per-character font. */
const t = (str: string, x: number, y: number, width = str.length * 4): PdfTextItem => ({ str, x, y, width });

const HEADER = (y: number): PdfTextItem[] => [
  t('Date', 30, y),
  t('Narration', 90, y),
  t('Withdrawal Amt.', 300, y),
  t('Deposit Amt.', 380, y),
  t('Balance', 450, y),
];

describe('pdfPagesToTable: with a header', () => {
  it('lines cells up under their header columns', () => {
    const page = [
      ...HEADER(800),
      t('05/05/26', 30, 786),
      t('UPI-NETFLIX-123@ybl', 90, 786),
      t('649.00', 300, 786),
      t('10000.00', 450, 786),
      t('06/05/26', 30, 772),
      t('NEFT CR-SALARY', 90, 772),
      t('85000.00', 380, 772),
      t('95000.00', 450, 772),
    ];
    const table = pdfPagesToTable([page]);
    expect(table?.hasHeader).toBe(true);
    expect(table?.rows).toEqual([
      ['Date', 'Narration', 'Withdrawal Amt.', 'Deposit Amt.', 'Balance'],
      ['05/05/26', 'UPI-NETFLIX-123@ybl', '649.00', '', '10000.00'],
      ['06/05/26', 'NEFT CR-SALARY', '', '85000.00', '95000.00'],
    ]);
  });

  it('puts a right-aligned number under the column whose right edge it matches', () => {
    // "Withdrawal Amt." spans 300-360. A short number ending at 360 starts far to the right of 300.
    const page = [...HEADER(800), t('05/05/26', 30, 786), t('NETFLIX', 90, 786), t('649.00', 336, 786)];
    expect(pdfPagesToTable([page])?.rows[1]).toEqual(['05/05/26', 'NETFLIX', '649.00', '', '']);
  });

  it('joins words of one narration and splits cells at wide gaps', () => {
    const page = [
      ...HEADER(800),
      t('05/05/26', 30, 786),
      t('UPI', 90, 786),
      t('NETFLIX', 108, 786), // 6-unit gap after "UPI" (ends at 102): a word space, not a column
      t('649.00', 300, 786),
    ];
    expect(pdfPagesToTable([page])?.rows[1]?.[1]).toBe('UPI NETFLIX');
  });

  it('appends a wrapped narration line to the row above, but not other text', () => {
    const page = [
      ...HEADER(800),
      t('05/05/26', 30, 786),
      t('UPI-PHARMEASY', 90, 786),
      t('1276.00', 300, 786),
      t('INTERNET ORDER 4411', 90, 772), // wrapped narration
      t('06/05/26', 30, 758),
      t('UPI-ZOMATO', 90, 758),
      t('450.00', 300, 758),
      t('Page 1 of 3 - Computer generated statement', 90, 600), // far below: a footer
    ];
    expect(pdfPagesToTable([page])?.rows.slice(1)).toEqual([
      ['05/05/26', 'UPI-PHARMEASY INTERNET ORDER 4411', '1276.00', '', ''],
      ['06/05/26', 'UPI-ZOMATO', '450.00', '', ''],
    ]);
  });

  it('skips headers repeated on later pages and keeps rows from every page', () => {
    const page1 = [...HEADER(800), t('05/05/26', 30, 786), t('A', 90, 786), t('1.00', 300, 786)];
    const page2 = [...HEADER(800), t('06/05/26', 30, 786), t('B', 90, 786), t('2.00', 300, 786)];
    const table = pdfPagesToTable([page1, page2]);
    expect(table?.rows.map((r) => r[0])).toEqual(['Date', '05/05/26', '06/05/26']);
  });

  it('ignores text above the header, such as the bank name and account details', () => {
    const page = [t('MY BANK LTD', 30, 830), t('Account: 1234', 30, 818), ...HEADER(800), t('05/05/26', 30, 786), t('X', 90, 786), t('1.00', 300, 786)];
    expect(pdfPagesToTable([page])?.rows).toHaveLength(2);
  });

  it('round-trips through the existing CSV parser', () => {
    const page = [...HEADER(800), t('05/05/26', 30, 786), t('UPI-NETFLIX', 90, 786), t('649.00', 300, 786), t('06/05/26', 30, 772), t('SALARY', 90, 772), t('1000.00', 380, 772)];
    const parsed = parseStatement(rowsToCsv(pdfPagesToTable([page])?.rows ?? []));
    expect(parsed.needsMapping).toBe(false);
    expect(parsed.transactions).toEqual([
      { date: '2026-05-05', narration: 'UPI-NETFLIX', amount: 64900, direction: 'debit' },
      { date: '2026-05-06', narration: 'SALARY', amount: 100000, direction: 'credit' },
    ]);
  });
});

describe('pdfPagesToTable: without a recognisable header', () => {
  const page = [
    t('05/05/26', 30, 786),
    t('UPI-NETFLIX', 90, 786),
    t('-649.00', 300, 786),
    t('06/05/26', 30, 772),
    t('SALARY', 90, 772),
    t('85000.00', 300, 772),
    t('Opening balance carried forward', 30, 760),
  ];

  it('keeps only the lines that start with a date, with no header, so the user maps the columns', () => {
    const table = pdfPagesToTable([page]);
    expect(table?.hasHeader).toBe(false);
    expect(table?.rows).toEqual([
      ['05/05/26', 'UPI-NETFLIX', '-649.00'],
      ['06/05/26', 'SALARY', '85000.00'],
    ]);
  });

  it('is handed to the existing column mapper, not guessed', () => {
    const parsed = parseStatement(rowsToCsv(pdfPagesToTable([page])?.rows ?? []));
    expect(parsed.needsMapping).toBe(true);
    expect(parsed.rawRows).toHaveLength(2);
    expect(parsed.headers).toEqual(['Column 1', 'Column 2', 'Column 3']);
  });
});

describe('pdfPagesToTable: nothing usable', () => {
  it('returns null for no pages, blank text or text without transactions', () => {
    expect(pdfPagesToTable([])).toBeNull();
    expect(pdfPagesToTable([[]])).toBeNull();
    expect(pdfPagesToTable([[t('   ', 30, 800)]])).toBeNull();
    expect(pdfPagesToTable([[t('Hello world', 30, 800), t('This is not a statement', 30, 786)]])).toBeNull();
  });

  it('returns null for a header with no dated rows under it', () => {
    expect(pdfPagesToTable([[...HEADER(800), t('Closing balance', 90, 786), t('100.00', 450, 786)]])).toBeNull();
  });
});
