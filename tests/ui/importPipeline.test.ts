import { readFileSync } from 'node:fs';
import Papa from 'papaparse';
import { describe, expect, it } from 'vitest';
import { detectRecurring } from '../../src/core/detectRecurring';
import { MAX_FILE_BYTES, applyMapping, parseStatement } from '../../src/core/parseStatement';
import { readStatementFile, type Readers, type StatementFile } from '../../src/ui/fileIntake';
import { ReaderError, readPdfPages, readXlsxSheets, type PdfjsLike } from '../../src/ui/statementReaders';
import { makePdf, makeXlsx, toArrayBuffer, type PdfPlacedText, type XlsxCell } from '../helpers/importFixtures';

const CSV_TEXT = readFileSync(new URL('../../data/sample-statement.csv', import.meta.url), 'utf8');
const csvRows = Papa.parse<string[]>(CSV_TEXT, { skipEmptyLines: 'greedy' }).data; // two preamble rows, a header, then data
const headerAt = csvRows.findIndex((r) => r[0] === 'Date');
const tableRows = csvRows.slice(headerAt);

const run = (text: string) => {
  const parsed = parseStatement(text);
  return { parsed, vampires: detectRecurring(parsed.transactions) };
};
const BASELINE = run(CSV_TEXT);

/** The real Excel reader, and the real pdf.js (its Node build, since the browser build needs a worker URL). */
async function nodePdfjs(): Promise<PdfjsLike> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs', import.meta.url).href;
  return pdfjs as unknown as PdfjsLike;
}
const READERS: Readers = { xlsx: readXlsxSheets, pdf: (data) => readPdfPages(data, nodePdfjs) };

function fileOf(name: string, bytes: Uint8Array, size = bytes.length): StatementFile {
  return { name, size, text: async () => new TextDecoder().decode(bytes), arrayBuffer: async () => toArrayBuffer(bytes) };
}

function pdfPagesOf(rows: string[][], perPage = 40): PdfPlacedText[][] {
  const xs = [28, 78, 292, 347, 397, 460, 520];
  const [header, ...data] = rows as [string[], ...string[][]];
  const chunks: string[][][] = [];
  for (let i = 0; i < data.length; i += perPage) chunks.push(data.slice(i, i + perPage));
  return chunks.map((chunk, page) => {
    const placed: PdfPlacedText[] = [];
    let y = 800;
    if (page === 0) {
      placed.push({ x: 30, y, text: csvRows[0]?.[0] ?? '', size: 7 });
      y -= 14;
      placed.push({ x: 30, y, text: csvRows[1]?.[0] ?? '', size: 7 });
      y -= 20;
    }
    for (const row of [header, ...chunk]) {
      row.forEach((cell, i) => {
        if (cell) placed.push({ x: xs[i] as number, y, text: cell, size: 7 });
      });
      y -= 14;
    }
    return placed;
  });
}

describe('Excel (.xlsx) goes through the same pipeline as CSV', () => {
  it('gives the same transactions and vampires as the CSV, even with preamble rows above the header', async () => {
    const xlsx = makeXlsx([csvRows as XlsxCell[][]]);
    const read = await readStatementFile(fileOf('statement.xlsx', xlsx), READERS);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    const { parsed, vampires } = run(read.text);
    expect(parsed.needsMapping).toBe(false);
    expect(parsed.transactions).toEqual(BASELINE.parsed.transactions);
    expect(parsed.skippedRows).toBe(BASELINE.parsed.skippedRows);
    expect(vampires).toEqual(BASELINE.vampires);
  });

  it('reads real date cells and numeric amounts', async () => {
    const asCells = tableRows.map((row, r): XlsxCell[] =>
      row.map((cell, c) => {
        if (r === 0) return cell;
        if ((c === 0 || c === 3) && /^\d\d\/\d\d\/\d\d$/.test(cell)) {
          const [d, m, y] = cell.split('/') as [string, string, string];
          return { date: `20${y}-${m}-${d}` };
        }
        if (c >= 4) return cell === '' ? null : Number(cell);
        return cell;
      }),
    );
    const read = await readStatementFile(fileOf('statement.xlsx', makeXlsx([asCells])), READERS);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(run(read.text).parsed.transactions).toEqual(BASELINE.parsed.transactions);
  });

  it('uses the sheet that holds the statement when a workbook has several', async () => {
    const xlsx = makeXlsx([[['Cover'], ['Notes']], tableRows as XlsxCell[][]]);
    const read = await readStatementFile(fileOf('statement.xlsx', xlsx), READERS);
    expect(read.ok && run(read.text).parsed.transactions).toEqual(BASELINE.parsed.transactions);
  });

  it('sends a sheet with no recognisable header to the column mapper', async () => {
    const rows: XlsxCell[][] = [['05/05/26', 'NETFLIX', 649], ['06/05/26', 'SPOTIFY', 139]];
    const read = await readStatementFile(fileOf('statement.xlsx', makeXlsx([rows])), READERS);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    const parsed = parseStatement(read.text);
    expect(parsed.needsMapping).toBe(true);
    expect(parsed.rawRows).toEqual([['05/05/26', 'NETFLIX', '649'], ['06/05/26', 'SPOTIFY', '139']]);
    const mapped = applyMapping(parsed.rawRows ?? [], parsed.headers ?? [], { date: 0, narration: 1, amount: 2, flipSign: true });
    expect(mapped.transactions.map((tx) => tx.narration)).toEqual(['NETFLIX', 'SPOTIFY']);
  });

  it('reports a workbook with no cells as empty', async () => {
    const read = await readStatementFile(fileOf('statement.xlsx', makeXlsx([[]])), READERS);
    expect(read).toEqual({ ok: false, error: 'empty' });
    expect(await readStatementFile(fileOf('statement.xlsx', makeXlsx([[[null, '']]])), READERS)).toEqual({ ok: false, error: 'empty' });
  });

  it('reports malformed files without throwing', async () => {
    const garbage = new TextEncoder().encode('this is not a zip file at all');
    expect(await readStatementFile(fileOf('statement.xlsx', garbage), READERS)).toEqual({ ok: false, error: 'spreadsheet-invalid' });
    const truncated = makeXlsx([tableRows as XlsxCell[][]]).slice(0, 120);
    expect(await readStatementFile(fileOf('statement.xlsx', truncated), READERS)).toEqual({ ok: false, error: 'spreadsheet-invalid' });
    const csvRenamed = new TextEncoder().encode(CSV_TEXT);
    expect(await readStatementFile(fileOf('statement.xlsx', csvRenamed), READERS)).toEqual({ ok: false, error: 'spreadsheet-invalid' });
  });
});

describe('PDF goes through the same pipeline as CSV', () => {
  it('gives the same transactions and vampires as the CSV for a multi-page text PDF with repeated headers', async () => {
    const pdf = makePdf(pdfPagesOf(tableRows));
    const read = await readStatementFile(fileOf('statement.pdf', pdf), READERS);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    const { parsed, vampires } = run(read.text);
    expect(parsed.needsMapping).toBe(false);
    expect(parsed.transactions).toEqual(BASELINE.parsed.transactions);
    expect(vampires).toEqual(BASELINE.vampires);
  }, 30_000);

  it('does not claim scanned or image-only PDFs: a page with no text is reported as such', async () => {
    const blank = makePdf([[]]);
    expect(await readStatementFile(fileOf('scan.pdf', blank), READERS)).toEqual({ ok: false, error: 'pdf-no-text' });
  });

  it('reports a PDF whose text is not a transaction table', async () => {
    const letter = makePdf([[{ x: 40, y: 780, text: 'Dear customer, thank you for banking with us.' }]]);
    expect(await readStatementFile(fileOf('letter.pdf', letter), READERS)).toEqual({ ok: false, error: 'pdf-no-table' });
  });

  it('hands dated lines with no header to the column mapper', async () => {
    const pdf = makePdf([
      [
        { x: 30, y: 800, text: '05/05/26' },
        { x: 90, y: 800, text: 'NETFLIX' },
        { x: 300, y: 800, text: '-649.00' },
        { x: 30, y: 786, text: '06/05/26' },
        { x: 90, y: 786, text: 'SPOTIFY' },
        { x: 300, y: 786, text: '-139.00' },
      ],
    ]);
    const read = await readStatementFile(fileOf('statement.pdf', pdf), READERS);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(parseStatement(read.text).needsMapping).toBe(true);
  });

  it('reports malformed PDFs without throwing', async () => {
    const garbage = new TextEncoder().encode('%PDF-1.4 definitely not a pdf');
    expect(await readStatementFile(fileOf('statement.pdf', garbage), READERS)).toEqual({ ok: false, error: 'pdf-invalid' });
    const csvRenamed = new TextEncoder().encode(CSV_TEXT);
    expect(await readStatementFile(fileOf('statement.pdf', csvRenamed), READERS)).toEqual({ ok: false, error: 'pdf-invalid' });
  });

  it('reports a password-protected PDF', async () => {
    const readers: Readers = { ...READERS, pdf: async () => { throw new ReaderError('pdf-encrypted'); } };
    expect(await readStatementFile(fileOf('locked.pdf', makePdf([[]])), readers)).toEqual({ ok: false, error: 'pdf-encrypted' });
    const pdfjs = { getDocument: () => ({ promise: Promise.reject(Object.assign(new Error('x'), { name: 'PasswordException' })) }) };
    await expect(readPdfPages(new ArrayBuffer(8), async () => pdfjs as unknown as PdfjsLike)).rejects.toMatchObject({ code: 'pdf-encrypted' });
  });

  it('maps an unexpected reader failure to a format-specific error', async () => {
    const boom: Readers = { xlsx: async () => { throw new Error('boom'); }, pdf: async () => { throw new Error('boom'); } };
    expect(await readStatementFile(fileOf('a.xlsx', new Uint8Array(4)), boom)).toEqual({ ok: false, error: 'spreadsheet-invalid' });
    expect(await readStatementFile(fileOf('a.pdf', new Uint8Array(4)), boom)).toEqual({ ok: false, error: 'pdf-invalid' });
  });
});

describe('format validation', () => {
  it('refuses legacy .xls and unknown types before reading anything', async () => {
    let reads = 0;
    const spy = (name: string): StatementFile => ({ name, size: 10, text: async () => (reads++, ''), arrayBuffer: async () => (reads++, new ArrayBuffer(10)) });
    expect(await readStatementFile(spy('old.xls'), READERS)).toEqual({ ok: false, error: 'xls-legacy' });
    expect(await readStatementFile(spy('macro.xlsm'), READERS)).toEqual({ ok: false, error: 'unsupported-type' });
    expect(await readStatementFile(spy('photo.png'), READERS)).toEqual({ ok: false, error: 'unsupported-type' });
    expect(reads).toBe(0);
  });

  it('applies the 10 MB limit and the empty check to Excel and PDF too, without reading them', async () => {
    let reads = 0;
    const big = (name: string, size: number): StatementFile => ({ name, size, text: async () => '', arrayBuffer: async () => (reads++, new ArrayBuffer(0)) });
    expect(await readStatementFile(big('a.xlsx', MAX_FILE_BYTES + 1), READERS)).toEqual({ ok: false, error: 'too-large' });
    expect(await readStatementFile(big('a.pdf', MAX_FILE_BYTES + 1), READERS)).toEqual({ ok: false, error: 'too-large' });
    expect(await readStatementFile(big('a.xlsx', 0), READERS)).toEqual({ ok: false, error: 'empty' });
    expect(await readStatementFile(big('a.pdf', 0), READERS)).toEqual({ ok: false, error: 'empty' });
    expect(reads).toBe(0);
  });

  it('reports an Excel or PDF file that cannot be read from disk', async () => {
    const unreadable: StatementFile = { name: 'a.xlsx', size: 10, text: async () => '', arrayBuffer: () => Promise.reject(new Error('denied')) };
    expect(await readStatementFile(unreadable, READERS)).toEqual({ ok: false, error: 'unreadable' });
    const noBuffer: StatementFile = { name: 'a.pdf', size: 10, text: async () => '' };
    expect(await readStatementFile(noBuffer, READERS)).toEqual({ ok: false, error: 'unreadable' });
  });

  it('CSV behaves exactly as before', async () => {
    const file: StatementFile = { name: 'statement.csv', size: CSV_TEXT.length, text: async () => CSV_TEXT };
    expect(await readStatementFile(file, READERS)).toEqual({ ok: true, text: CSV_TEXT });
  });
});

describe('statement data stays in the browser', () => {
  const sources = ['fileIntake.ts', 'statementReaders.ts', 'download.ts'].map((f) => readFileSync(new URL(`../../src/ui/${f}`, import.meta.url), 'utf8'));
  const core = ['importFormats.ts', 'tableToCsv.ts', 'pdfTable.ts'].map((f) => readFileSync(new URL(`../../src/core/${f}`, import.meta.url), 'utf8'));

  it('the import code makes no network calls and sends nothing anywhere', () => {
    for (const src of [...sources.slice(0, 2), ...core]) {
      expect(src).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|new Image\(/);
    }
  });

  it('pdf.js is configured without eval and the worker comes from this site\'s own bundle', () => {
    const readers = sources[1] as string;
    expect(readers).toContain('isEvalSupported: false');
    expect(readers).toContain("pdf.worker.min.mjs?url");
    expect(readers).not.toMatch(/https?:\/\//);
  });

  it('the Content Security Policy is unchanged: no remote connect, script or worker sources', () => {
    const config = readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8');
    expect(config).toContain(`"connect-src 'self'"`);
    expect(config).toContain(`"script-src 'self'"`);
    expect(config).not.toMatch(/(script|connect|worker|default)-src[^"]*https?:/);
  });

  it('the Excel and PDF libraries are loaded on demand, so CSV users never download them', () => {
    const readers = sources[1] as string;
    expect(readers).toContain("await import('read-excel-file/browser')");
    expect(readers).toContain("import('pdfjs-dist')");
    expect(readers).not.toMatch(/^import .* from '(read-excel-file|pdfjs-dist)/m);
  });
});

describe('Excel with a Debit/Credit "Type" column (regression)', () => {
  it('detects the same five recurring charges as the CSV version', async () => {
    const csv = readFileSync(new URL('../fixtures/type-column-recurring.csv', import.meta.url), 'utf8');
    const rows = Papa.parse<string[]>(csv, { skipEmptyLines: 'greedy' }).data.map((row, r): XlsxCell[] =>
      row.map((cell, c) => (r > 0 && c === 2 ? Number(cell) : cell)),
    );
    const read = await readStatementFile(fileOf('valid_recurring_test.xlsx', makeXlsx([rows])), READERS);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    const { parsed, vampires } = run(read.text);
    expect(parsed.transactions).toHaveLength(19);
    expect(parsed.transactions.filter((t) => t.direction === 'debit')).toHaveLength(17);
    expect(vampires.map((v) => v.key).sort()).toEqual(['ADOBE', 'AMAZON PRIME', 'CLOUD STORAGE', 'NETFLIX', 'SPOTIFY']);
  });
});