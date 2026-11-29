import { parseDate } from './dates';
import { isHeaderRow } from './parseStatement';

/** One piece of text from a PDF page, in PDF units (origin at the bottom left, y grows upwards). */
export interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
}

export interface PdfTable {
  /** Rows of cells. When `hasHeader` is true the first row is the header. */
  rows: string[][];
  hasHeader: boolean;
}

interface Cell {
  text: string;
  x0: number;
  x1: number;
}

interface Line {
  page: number;
  y: number;
  cells: Cell[];
}

interface Column {
  text: string;
  x0: number;
  x1: number;
  /** Cells whose left edge is at or beyond this x belong to this column (until the next one). */
  start: number;
}

const LINE_TOLERANCE = 2.5;
const NARRATION = /narration|description|particulars|details|remarks/i;
const NUMBER_LIKE = /^[\d,.\-\s]+(?:cr|dr)?\.?$/i;

/** Groups a page's text pieces into visual lines, and each line into cells split at wide gaps. */
function buildLines(items: ReadonlyArray<PdfTextItem>, page: number): Line[] {
  const pieces = items.filter((item) => item.str.trim() !== '').sort((a, b) => b.y - a.y || a.x - b.x);
  const groups: PdfTextItem[][] = [];
  let currentY = Number.NaN;
  for (const item of pieces) {
    if (groups.length > 0 && Math.abs(item.y - currentY) <= LINE_TOLERANCE) {
      (groups[groups.length - 1] as PdfTextItem[]).push(item);
    } else {
      groups.push([item]);
      currentY = item.y;
    }
  }

  return groups.map((group) => {
    const sorted = [...group].sort((a, b) => a.x - b.x);
    const cells: Cell[] = [];
    let raw = '';
    let x0 = 0;
    let x1 = 0;
    let charWidth = 0;
    const flush = () => {
      const text = raw.replace(/\s+/g, ' ').trim();
      if (text) cells.push({ text, x0, x1 });
    };
    sorted.forEach((item, index) => {
      const itemChar = item.width / Math.max(item.str.length, 1);
      if (index === 0) {
        raw = item.str;
        x0 = item.x;
      } else {
        const gap = item.x - x1;
        if (gap > Math.max(3, 1.5 * charWidth)) {
          flush();
          raw = item.str;
          x0 = item.x;
        } else {
          const needsSpace = gap > 0.15 * charWidth && !/\s$/.test(raw) && !/^\s/.test(item.str);
          raw += (needsSpace ? ' ' : '') + item.str;
        }
      }
      x1 = item.x + item.width;
      charWidth = itemChar;
    });
    flush();
    return { page, y: (sorted[0] as PdfTextItem).y, cells };
  });
}

function median(values: number[]): number {
  if (values.length === 0) return 14;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] as number;
}

function buildColumns(header: Cell[]): Column[] {
  return header.map((cell, index) => {
    const previous = header[index - 1];
    return {
      text: cell.text,
      x0: cell.x0,
      x1: cell.x1,
      start: previous ? (previous.x1 + cell.x0) / 2 : Number.NEGATIVE_INFINITY,
    };
  });
}

/** Which header column a cell belongs to: a right-aligned number lines up by its right edge, anything else by its left edge. */
function columnFor(cell: Cell, columns: Column[]): number {
  if (NUMBER_LIKE.test(cell.text)) {
    let best = -1;
    let bestDiff = 8;
    columns.forEach((column, index) => {
      const diff = Math.abs(cell.x1 - column.x1);
      if (diff <= bestDiff) {
        best = index;
        bestDiff = diff;
      }
    });
    if (best >= 0) return best;
  }
  let index = 0;
  columns.forEach((column, i) => {
    if (cell.x0 >= column.start) index = i;
  });
  return index;
}

function dateColumnOf(columns: Column[]): number {
  const dates = columns.map((c, i) => ({ c, i })).filter(({ c }) => /date/i.test(c.text));
  return (dates.find(({ c }) => !/value/i.test(c.text)) ?? dates[0])?.i ?? 0;
}

/**
 * Rebuilds a transaction table from positioned PDF text. It finds the header line (a date-like
 * and a narration-like cell), lines every following cell up under its header column, starts a
 * new row at each line with a date, and appends wrapped narration lines to the row above.
 *
 * It does not know any bank's layout. With no recognisable header it returns just the lines
 * that start with a date, so the user can map the columns by hand. Returns null when nothing
 * looks like a transaction.
 */
export function pdfPagesToTable(pages: ReadonlyArray<ReadonlyArray<PdfTextItem>>): PdfTable | null {
  const lines = pages.flatMap((items, page) => buildLines(items, page));
  const headerAt = lines.findIndex((line) => isHeaderRow(line.cells.map((c) => c.text)));

  if (headerAt < 0) {
    const dated = lines.filter((line) => line.cells.length >= 2 && parseDate(line.cells[0]?.text ?? '') !== null);
    if (dated.length === 0) return null;
    const width = Math.max(...dated.map((line) => line.cells.length));
    return {
      hasHeader: false,
      rows: dated.map((line) => [...line.cells.map((c) => c.text), ...Array<string>(width - line.cells.length).fill('')]),
    };
  }

  const headerLine = lines[headerAt] as Line;
  const columns = buildColumns(headerLine.cells);
  const dateColumn = dateColumnOf(columns);
  const narrationColumn = Math.max(0, columns.findIndex((c) => NARRATION.test(c.text)));

  const gaps: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    const previous = lines[i - 1] as Line;
    const line = lines[i] as Line;
    if (previous.page === line.page) gaps.push(previous.y - line.y);
  }
  const maxContinuationGap = 1.5 * median(gaps.filter((g) => g > 0));

  const rows: string[][] = [];
  let previous: Line | null = null;
  for (const line of lines.slice(headerAt + 1)) {
    if (isHeaderRow(line.cells.map((c) => c.text))) {
      previous = null; // the header repeated at the top of a later page
      continue;
    }
    const assigned: string[][] = columns.map(() => []);
    for (const cell of line.cells) (assigned[columnFor(cell, columns)] as string[]).push(cell.text);
    const texts = assigned.map((parts) => parts.join(' '));

    if (parseDate(texts[dateColumn] ?? '') !== null) {
      rows.push(texts);
    } else if (
      rows.length > 0 &&
      previous !== null &&
      previous.page === line.page &&
      previous.y - line.y <= maxContinuationGap &&
      texts.every((text, i) => text === '' || i === narrationColumn)
    ) {
      const last = rows[rows.length - 1] as string[];
      last[narrationColumn] = `${last[narrationColumn] ?? ''} ${texts[narrationColumn] ?? ''}`.trim();
    }
    previous = line;
  }

  if (rows.length === 0) return null;
  return { hasHeader: true, rows: [columns.map((c) => c.text), ...rows] };
}
