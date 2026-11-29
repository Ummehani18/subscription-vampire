import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { detectRecurring } from '../src/core/detectRecurring';
import { parseStatement } from '../src/core/parseStatement';

// Regression: a statement with an unsigned Amount column and a "Type" column holding Debit/Credit was
// read by sign alone, so every (positive) debit became a credit and nothing was ever detected.
const CSV = readFileSync(new URL('./fixtures/type-column-recurring.csv', import.meta.url), 'utf8');

describe('Dr/Cr words in a "Type" column', () => {
  const parsed = parseStatement(CSV);

  it('imports every row, in paise, with ISO dates', () => {
    expect(parsed.needsMapping).toBe(false);
    expect(parsed.skippedRows).toBe(0);
    expect(parsed.transactions).toHaveLength(19);
    expect(parsed.transactions[0]).toEqual({ date: '2026-01-05', narration: 'Netflix Subscription', amount: 64900, direction: 'debit' });
    expect(parsed.transactions.find((t) => t.narration === 'Grocery Store')?.amount).toBe(235650);
  });

  it('takes the direction from the Type column, not from the sign of the amount', () => {
    const debits = parsed.transactions.filter((t) => t.direction === 'debit');
    const credits = parsed.transactions.filter((t) => t.direction === 'credit');
    expect(debits).toHaveLength(17);
    expect(credits.map((t) => t.narration).sort()).toEqual(['Refund - Netflix', 'Salary']);
    // A negative amount marked Credit is a credit (a refund), not a debit.
    expect(credits.find((t) => t.narration === 'Refund - Netflix')).toMatchObject({ amount: 64900, direction: 'credit' });
  });

  it('then detects the five recurring charges with the existing rules, and nothing else', () => {
    const vampires = detectRecurring(parsed.transactions);
    expect(vampires.map((v) => v.key).sort()).toEqual(['ADOBE', 'AMAZON PRIME', 'CLOUD STORAGE', 'NETFLIX', 'SPOTIFY']);
    for (const v of vampires) {
      expect(v.cadence).toBe('monthly');
      expect(v.occurrences).toBe(3);
      expect(v.priceChange).toBeUndefined();
    }
    const byKey = Object.fromEntries(vampires.map((v) => [v.key, v]));
    expect(byKey.NETFLIX).toMatchObject({ currentAmount: 64900, annualDrain: 778800, transactionDates: ['2026-01-05', '2026-02-05', '2026-03-05'] });
    expect(byKey.SPOTIFY?.currentAmount).toBe(11900);
    expect(byKey['AMAZON PRIME']?.currentAmount).toBe(29900);
    expect(byKey.ADOBE?.currentAmount).toBe(167900);
    expect(byKey['CLOUD STORAGE']).toMatchObject({ currentAmount: 19900, transactionDates: ['2026-03-12', '2026-04-12', '2026-05-12'] });
    // One-off debits and credits are not recurring charges.
    expect(vampires.some((v) => v.key === 'ELECTRICITY BILL' || v.key === 'GROCERY STORE' || v.key === 'SALARY')).toBe(false);
  });

  it('does not count the refund as a Netflix debit', () => {
    const netflix = detectRecurring(parsed.transactions).find((v) => v.key === 'NETFLIX');
    expect(netflix?.occurrences).toBe(3);
  });
});

describe('"Type" column variants', () => {
  const rows = (header: string, a: string, b: string) =>
    `${header}\n2026-01-05,NETFLIX,649.00,${a}\n2026-02-05,NETFLIX,649.00,${a}\n2026-03-05,NETFLIX,649.00,${a}\n2026-03-06,SALARY,5000.00,${b}\n`;

  it.each([
    ['Date,Narration,Amount,Txn Type', 'Dr', 'Cr'],
    ['Date,Narration,Amount,Transaction Type', 'DR', 'CR'],
    ['Date,Narration,Amount,Type', 'Debit', 'Credit'],
    ['Date,Narration,Amount,Tran Type', 'D', 'C'],
  ])('%s with %s/%s', (header, debit, credit) => {
    const { transactions } = parseStatement(rows(header, debit, credit));
    expect(transactions.map((t) => t.direction)).toEqual(['debit', 'debit', 'debit', 'credit']);
  });

  it('keeps reading by sign when the Type column holds payment modes, not Dr/Cr', () => {
    const csv = 'Date,Narration,Amount,Type\n2026-01-05,NETFLIX,-649.00,UPI\n2026-01-06,SALARY,5000.00,NEFT\n';
    expect(parseStatement(csv).transactions.map((t) => t.direction)).toEqual(['debit', 'credit']);
  });

  it('still prefers a real Dr/Cr indicator column header', () => {
    const csv = 'Date,Narration,Amount,Dr/Cr\n2026-01-05,NETFLIX,649.00,Dr\n2026-01-06,SALARY,5000.00,Cr\n';
    expect(parseStatement(csv).transactions.map((t) => t.direction)).toEqual(['debit', 'credit']);
  });
});
