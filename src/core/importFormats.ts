/** Statement file formats the importer knows about, decided by the file name alone. */
export type StatementFormat = 'csv' | 'xlsx' | 'xls' | 'pdf';

/**
 * `xls` is recognised only so it can be refused with a clear message: the maintained,
 * lightweight spreadsheet readers handle `.xlsx` (a zip of XML), not the old binary format.
 */
export function detectFormat(name: string): StatementFormat | null {
  const match = /\.([a-z0-9]+)$/i.exec(name.trim());
  switch (match?.[1]?.toLowerCase()) {
    case 'csv':
      return 'csv';
    case 'xlsx':
      return 'xlsx';
    case 'xls':
      return 'xls';
    case 'pdf':
      return 'pdf';
    default:
      return null;
  }
}

/** The `accept` attribute of the file picker. `.xls` is deliberately absent. */
export const ACCEPT_ATTRIBUTE =
  '.csv,.xlsx,.pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/pdf';
