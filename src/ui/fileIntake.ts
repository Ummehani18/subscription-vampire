import { detectFormat } from '../core/importFormats';
import { MAX_FILE_BYTES, validateFile } from '../core/parseStatement';
import { pdfPagesToTable, type PdfTextItem } from '../core/pdfTable';
import { pickStatementSheet, rowsToCsv } from '../core/tableToCsv';
import { ReaderError, readPdfPages, readXlsxSheets, type ReaderErrorCode, type Sheets } from './statementReaders';

/** Why an uploaded file was not accepted. */
export type UploadError =
  | 'empty'
  | 'too-large'
  | 'unreadable'
  | 'unsupported-type'
  | 'xls-legacy'
  | ReaderErrorCode
  | 'pdf-no-text'
  | 'pdf-no-table';

/** The parts of a browser `File` this module needs, so it can be tested without a DOM. */
export interface StatementFile {
  name: string;
  size: number;
  text(): Promise<string>;
  /** Needed for Excel and PDF files. */
  arrayBuffer?(): Promise<ArrayBuffer>;
}

/** On success, `text` is CSV text: the file itself for a CSV, or the extracted table for Excel and PDF. */
export type ReadResult = { ok: true; text: string } | { ok: false; error: UploadError };

/** The Excel and PDF extractors, replaceable in tests. */
export interface Readers {
  xlsx(data: ArrayBuffer): Promise<Sheets>;
  pdf(data: ArrayBuffer): Promise<PdfTextItem[][]>;
}

const defaultReaders: Readers = { xlsx: readXlsxSheets, pdf: (data) => readPdfPages(data) };

export const UPLOAD_ERROR_MESSAGES: Readonly<Record<UploadError, string>> = {
  'unsupported-type': "That file type isn't supported. Choose a .csv, .xlsx or text-based .pdf statement.",
  'xls-legacy':
    "Old Excel (.xls) files aren't supported. Open it in Excel, save it as .xlsx or .csv, and try again.",
  empty: 'That file is empty. Choose a statement that has transactions in it.',
  'too-large': 'That file is larger than 10 MB. Export a shorter date range and try again.',
  unreadable: "That file couldn't be read. Try exporting it again.",
  'spreadsheet-invalid':
    "That Excel file couldn't be read. It may be damaged or password-protected. Save it again as .xlsx or .csv and try again.",
  'pdf-invalid': "That PDF couldn't be read. It may be damaged. Download it again, or use your bank's CSV or Excel export.",
  'pdf-encrypted': 'That PDF is password-protected. Remove the password, or use your bank\'s CSV or Excel export.',
  'pdf-no-text':
    "No text could be read from that PDF. Scanned or image-only statements aren't supported because the app has no OCR. Download the text-based PDF, or the CSV or Excel version, from your bank.",
  'pdf-no-table':
    "That PDF has text, but no transaction table could be recognised in it. Use your bank's CSV or Excel export instead.",
};

async function readBytes(file: StatementFile): Promise<ArrayBuffer | null> {
  if (!file.arrayBuffer) return null;
  try {
    return await file.arrayBuffer();
  } catch {
    return null;
  }
}

/**
 * Validates a statement file and turns it into CSV text for the one shared pipeline
 * (`parseStatement`, column mapping, detection), all locally (Req 1.1, 1.2).
 * The name and size are checked before anything is read, so an unsupported or oversized
 * file is never loaded into memory. Never throws.
 */
export async function readStatementFile(file: StatementFile, readers: Readers = defaultReaders): Promise<ReadResult> {
  const format = detectFormat(file.name);
  if (format === null) return { ok: false, error: 'unsupported-type' };
  if (format === 'xls') return { ok: false, error: 'xls-legacy' };

  if (format === 'csv') return readCsv(file);

  if (file.size > MAX_FILE_BYTES) return { ok: false, error: 'too-large' };
  if (!(file.size > 0)) return { ok: false, error: 'empty' };
  const data = await readBytes(file);
  if (data === null) return { ok: false, error: 'unreadable' };

  try {
    if (format === 'xlsx') {
      const table = pickStatementSheet(await readers.xlsx(data));
      return table === null ? { ok: false, error: 'empty' } : { ok: true, text: rowsToCsv(table) };
    }
    const pages = await readers.pdf(data);
    if (!pages.some((items) => items.some((item) => item.str.trim() !== ''))) return { ok: false, error: 'pdf-no-text' };
    const table = pdfPagesToTable(pages);
    return table === null ? { ok: false, error: 'pdf-no-table' } : { ok: true, text: rowsToCsv(table.rows) };
  } catch (error) {
    if (error instanceof ReaderError) return { ok: false, error: error.code };
    return { ok: false, error: format === 'xlsx' ? 'spreadsheet-invalid' : 'pdf-invalid' };
  }
}

async function readCsv(file: StatementFile): Promise<ReadResult> {
  // With no text yet, validateFile reports 'empty' for any file that passes the name
  // and size checks; a non-zero size means the content still has to be read.
  const precheck = validateFile(file.name, file.size, '');
  if (precheck !== null && !(precheck === 'empty' && file.size > 0)) {
    return { ok: false, error: precheck === 'not-csv' ? 'unsupported-type' : precheck };
  }

  let text: string;
  try {
    text = await file.text();
  } catch {
    return { ok: false, error: 'unreadable' };
  }
  const error = validateFile(file.name, file.size, text);
  if (error === null) return { ok: true, text };
  return { ok: false, error: error === 'not-csv' ? 'unsupported-type' : error };
}
