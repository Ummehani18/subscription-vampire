import type { PdfTextItem } from '../core/pdfTable';
import type { RawCell } from '../core/tableToCsv';

/**
 * Local extraction of Excel and PDF files. Everything runs in this browser tab: the
 * libraries are loaded on demand (so CSV users never download them) from this site's own
 * bundle, and nothing here makes a network request with the file's contents.
 */

export type ReaderErrorCode = 'spreadsheet-invalid' | 'pdf-invalid' | 'pdf-encrypted';

export class ReaderError extends Error {
  constructor(readonly code: ReaderErrorCode) {
    super(code);
    this.name = 'ReaderError';
  }
}

/** Every sheet of a workbook, each as rows of cells. */
export type Sheets = RawCell[][][];

/** The parts of pdf.js that are used, so tests can supply the Node build instead. */
export interface PdfjsLike {
  getDocument(options: Record<string, unknown>): {
    promise: Promise<{
      numPages: number;
      getPage(n: number): Promise<{ getTextContent(): Promise<{ items: unknown[] }> }>;
    }>;
    destroy?(): Promise<void>;
  };
}

export async function readXlsxSheets(data: ArrayBuffer): Promise<Sheets> {
  try {
    const { default: readXlsxFile } = await import('read-excel-file/browser');
    const sheets = await readXlsxFile(data);
    return sheets.map((sheet) => sheet.data as RawCell[][]);
  } catch {
    // Damaged, password-protected, not really an .xlsx, or an unsupported layout.
    throw new ReaderError('spreadsheet-invalid');
  }
}

async function loadPdfjs(): Promise<PdfjsLike> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  // The worker file is part of this site's own bundle, so the page's script-src 'self' covers it.
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs as unknown as PdfjsLike;
}

function isTextItem(item: unknown): item is { str: string; transform: number[]; width: number } {
  const candidate = item as { str?: unknown; transform?: unknown; width?: unknown };
  return typeof candidate.str === 'string' && Array.isArray(candidate.transform) && typeof candidate.width === 'number';
}

/** The text of every page with its position. Scanned (image-only) pages simply yield no items. */
export async function readPdfPages(data: ArrayBuffer, load: () => Promise<PdfjsLike> = loadPdfjs): Promise<PdfTextItem[][]> {
  let pdfjs: PdfjsLike;
  try {
    pdfjs = await load();
  } catch {
    throw new ReaderError('pdf-invalid');
  }
  try {
    const task = pdfjs.getDocument({
      data: new Uint8Array(data),
      isEvalSupported: false, // keeps the page's CSP free of 'unsafe-eval'
      disableFontFace: true,
      useSystemFonts: false,
      verbosity: 0,
    });
    const document = await task.promise;
    const pages: PdfTextItem[][] = [];
    try {
      for (let n = 1; n <= document.numPages; n++) {
        const page = await document.getPage(n);
        const content = await page.getTextContent();
        pages.push(
          content.items.filter(isTextItem).map((item) => ({
            str: item.str,
            x: item.transform[4] ?? 0,
            y: item.transform[5] ?? 0,
            width: item.width,
          })),
        );
      }
    } finally {
      await task.destroy?.(); // frees the worker and the document
    }
    return pages;
  } catch (error) {
    if ((error as { name?: string } | null)?.name === 'PasswordException') throw new ReaderError('pdf-encrypted');
    throw new ReaderError('pdf-invalid');
  }
}
