import Papa from 'papaparse';
import { isHeaderRow } from './parseStatement';

/** One spreadsheet cell as a reader returns it. */
export type RawCell = string | number | boolean | Date | null | undefined;

const two = (n: number) => String(n).padStart(2, '0');

/** A cell as the text the CSV parser expects. Dates become YYYY-MM-DD (UTC), so no time zone leaks in. */
export function cellToText(value: RawCell): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return '';
    return `${value.getUTCFullYear()}-${two(value.getUTCMonth() + 1)}-${two(value.getUTCDate())}`;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    const text = String(value);
    return /e/i.test(text) ? value.toFixed(2) : text; // avoid 1e-7 style output
  }
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  return value.trim();
}

/** Rows of cells to strings, dropping rows that are entirely empty. */
export function rowsToText(rows: ReadonlyArray<ReadonlyArray<RawCell>>): string[][] {
  return rows.map((row) => row.map(cellToText)).filter((row) => row.some((cell) => cell !== ''));
}

/**
 * Picks the sheet that holds the statement: the first with a header row (a date-like and
 * a narration-like cell), else the one with the most rows. Returns null if all are empty.
 */
export function pickStatementSheet(sheets: ReadonlyArray<ReadonlyArray<ReadonlyArray<RawCell>>>): string[][] | null {
  const texts = sheets.map(rowsToText).filter((rows) => rows.length > 0);
  if (texts.length === 0) return null;
  return texts.find((rows) => rows.some(isHeaderRow)) ?? texts.reduce((best, rows) => (rows.length > best.length ? rows : best));
}

/** Text rows to CSV, so they go through the same `parseStatement` as an uploaded CSV. */
export function rowsToCsv(rows: ReadonlyArray<ReadonlyArray<string>>): string {
  return Papa.unparse(rows.map((row) => [...row]), { newline: '\n' });
}
