export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export const SUPPORTED_EXTENSIONS = ['.txt', '.csv', '.xls', '.xlsx'] as const;
export type SupportedExtension = (typeof SUPPORTED_EXTENSIONS)[number];

export type ColumnMatchedBy = 'header' | 'content' | 'cells' | 'single-column' | 'all-cells';

export interface ColumnDetectionResult {
  columnIndex: number;
  headerRowIndex: number | null;
  headerName: string | null;
  matchedBy: ColumnMatchedBy;
}

export interface FileExtractionResult {
  fileName: string;
  extension: SupportedExtension;
  text: string;
  lineCount: number;
  sheetName?: string;
  columnName?: string | null;
  columnMatchedBy?: ColumnMatchedBy;
}

export class FileUploadError extends Error {
  public readonly code: 'WRONG_TYPE' | 'TOO_LARGE' | 'EMPTY_FILE' | 'UNREADABLE' | 'NO_DATA';

  constructor(
    code: 'WRONG_TYPE' | 'TOO_LARGE' | 'EMPTY_FILE' | 'UNREADABLE' | 'NO_DATA',
    message: string,
  ) {
    super(message);
    this.name = 'FileUploadError';
    this.code = code;
  }
}

// Header scoring patterns (higher = stronger match)
const STRONG_HEADER_RE = /^(?:cin|llpin|cin[\s/_-]*llpin|llpin[\s/_-]*cin)(?:[\s_-]*(?:no|num|number|id|code))?$/;
const PHRASE_HEADER_RE =
  /(?:corporate\s+identity\s+number|corporate\s+identification\s+number|llp\s+identification\s+number|\bcin\b|\bllpin\b)/;
const GENERIC_ID_HEADER_RE = /^(?:mca\s*id|entity\s*id|registration\s*(?:no|num|number|id)|identifier|company\s*id)$/;

// Content detection patterns (permissive enough to catch minor spacing/OCR errors in a CIN/LLPIN column)
const PREFIX_LABEL_RE = /^(?:CIN|CPIN|LLPIN)(?:\s*:\s*|\s+-\s*)/i;
const INVISIBLE_RE = /[\u200B-\u200D\uFEFF\u00AD]/g;
const UNICODE_DASH_RE = /[\u2010-\u2015\u2212]/g;
const CIN_STRICT_CONTENT_RE = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;
const CIN_LOOSE_CONTENT_RE = /^[A-Z0-9]{21}$/;
const LLPIN_STRICT_CONTENT_RE = /^[A-Z]{3}-?[0-9]{4}$/;

function getExtension(fileName: string): SupportedExtension | null {
  const lower = fileName.trim().toLowerCase();
  for (const ext of SUPPORTED_EXTENSIONS) {
    if (lower.endsWith(ext)) {
      return ext;
    }
  }
  return null;
}

function normalizeHeader(cell: string): string {
  return cell
    .replace(INVISIBLE_RE, '')
    .trim()
    .toLowerCase()
    .replace(/[.:()[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreHeaderCell(raw: string): number {
  // Never treat a cell that already looks like a CIN/LLPIN value as a header
  if (scoreContentCell(raw) > 0) {
    return 0;
  }
  const norm = normalizeHeader(raw);
  if (!norm || norm.length > 60) {
    return 0;
  }
  if (STRONG_HEADER_RE.test(norm)) {
    return 100;
  }
  if (PHRASE_HEADER_RE.test(norm)) {
    // Penalise headers like "CIN Status" or "CIN Remarks" slightly vs plain CIN/LLPIN
    if (/\b(?:status|result|error|warning|remark|note|date|type|state|name|year)\b/.test(norm)) {
      return 30;
    }
    return 80;
  }
  if (GENERIC_ID_HEADER_RE.test(norm)) {
    return 40;
  }
  return 0;
}

function scoreContentCell(raw: string): number {
  let cleaned = raw
    .replace(INVISIBLE_RE, '')
    .replace(UNICODE_DASH_RE, '-')
    .trim();
  if (!cleaned) {
    return 0;
  }
  cleaned = cleaned.replace(PREFIX_LABEL_RE, '').trim().toUpperCase();
  const compact = cleaned.replace(/\s+/g, '');

  if (CIN_STRICT_CONTENT_RE.test(compact)) {
    return 3;
  }
  if (LLPIN_STRICT_CONTENT_RE.test(compact)) {
    return 3;
  }
  // Likely a CIN with a typo (21 alphanumeric chars mixing letters and digits)
  if (CIN_LOOSE_CONTENT_RE.test(compact) && /[A-Z]/.test(compact) && /[0-9]/.test(compact)) {
    return 1;
  }
  return 0;
}

function getMaxColumnCount(rows: ReadonlyArray<ReadonlyArray<string>>): number {
  let max = 0;
  for (let i = 0; i < rows.length; i += 1) {
    if (rows[i].length > max) {
      max = rows[i].length;
    }
  }
  return max;
}

function isRowEmpty(row: ReadonlyArray<string>): boolean {
  for (let i = 0; i < row.length; i += 1) {
    if (row[i].replace(INVISIBLE_RE, '').trim().length > 0) {
      return false;
    }
  }
  return true;
}

/**
 * Detect which column contains CIN / LLPIN identifiers from a 2D table of strings.
 * Checks header names in the first 5 non-empty rows first, then falls back to content scoring.
 */
export function detectIdentifierColumn(
  rows: ReadonlyArray<ReadonlyArray<string>>,
): ColumnDetectionResult | null {
  const nonEmptyRowIndices: number[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    if (!isRowEmpty(rows[i])) {
      nonEmptyRowIndices.push(i);
    }
  }

  if (nonEmptyRowIndices.length === 0) {
    return null;
  }

  const colCount = getMaxColumnCount(rows);
  if (colCount === 0) {
    return null;
  }

  // 1. Header-based detection across the first 5 non-empty rows
  const scanHeaderRows = Math.min(5, nonEmptyRowIndices.length);
  let bestHeaderScore = 0;
  let bestHeaderCol = -1;
  let bestHeaderRow = -1;
  let bestHeaderName = '';

  for (let r = 0; r < scanHeaderRows; r += 1) {
    const rowIdx = nonEmptyRowIndices[r];
    const row = rows[rowIdx];
    for (let c = 0; c < row.length; c += 1) {
      const cell = row[c] ?? '';
      const score = scoreHeaderCell(cell);
      if (score > bestHeaderScore) {
        bestHeaderScore = score;
        bestHeaderCol = c;
        bestHeaderRow = rowIdx;
        bestHeaderName = cell.replace(INVISIBLE_RE, '').trim();
      }
    }
  }

  if (bestHeaderCol >= 0) {
    return {
      columnIndex: bestHeaderCol,
      headerRowIndex: bestHeaderRow,
      headerName: bestHeaderName || null,
      matchedBy: 'header',
    };
  }

  // 2. Content-based detection: score every column across rows (sample up to 2,000 non-empty rows)
  const sampleLimit = Math.min(2_000, nonEmptyRowIndices.length);
  let bestContentScore = 0;
  let bestContentCol = -1;

  for (let c = 0; c < colCount; c += 1) {
    let colScore = 0;
    for (let r = 0; r < sampleLimit; r += 1) {
      const row = rows[nonEmptyRowIndices[r]];
      const cell = row[c] ?? '';
      colScore += scoreContentCell(cell);
    }
    if (colScore > bestContentScore) {
      bestContentScore = colScore;
      bestContentCol = c;
    }
  }

  if (bestContentCol >= 0 && bestContentScore > 0) {
    return {
      columnIndex: bestContentCol,
      headerRowIndex: null,
      headerName: null,
      matchedBy: 'content',
    };
  }

  // 3. Single-column fallback
  if (colCount === 1) {
    return {
      columnIndex: 0,
      headerRowIndex: null,
      headerName: null,
      matchedBy: 'single-column',
    };
  }

  return null;
}

/**
 * Return every non-empty cell in row-major order.
 */
export function extractAllNonEmptyCells(rows: ReadonlyArray<ReadonlyArray<string>>): string[] {
  const values: string[] = [];
  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r];
    if (!row) continue;
    for (let c = 0; c < row.length; c += 1) {
      const cleaned = (row[c] ?? '').replace(INVISIBLE_RE, '').trim();
      if (cleaned.length > 0) {
        values.push(cleaned);
      }
    }
  }
  return values;
}

/**
 * Extract identifier strings from a 2D table using detectIdentifierColumn.
 * When no header is found and CIN/LLPIN-like cells appear across multiple columns,
 * extracts all matching cells in row-major order instead of silently dropping columns.
 */
export function extractIdentifiersFromRows(
  rows: ReadonlyArray<ReadonlyArray<string>>,
): {
  identifiers: string[];
  detection: ColumnDetectionResult | null;
} {
  const detection = detectIdentifierColumn(rows);
  if (!detection) {
    return { identifiers: [], detection: null };
  }

  // If no header matched and content matches exist in multiple columns, collect all matching cells
  if (detection.matchedBy === 'content') {
    const colCount = getMaxColumnCount(rows);
    const matchingCols = new Set<number>();
    for (let r = 0; r < rows.length; r += 1) {
      const row = rows[r];
      if (!row) continue;
      for (let c = 0; c < Math.min(colCount, row.length); c += 1) {
        if (scoreContentCell(row[c] ?? '') > 0) {
          matchingCols.add(c);
          if (matchingCols.size >= 2) break;
        }
      }
      if (matchingCols.size >= 2) break;
    }

    if (matchingCols.size >= 2) {
      const identifiers: string[] = [];
      for (let r = 0; r < rows.length; r += 1) {
        const row = rows[r];
        if (!row) continue;
        for (let c = 0; c < row.length; c += 1) {
          const cleaned = (row[c] ?? '').replace(INVISIBLE_RE, '').trim();
          if (cleaned.length > 0 && scoreContentCell(cleaned) > 0) {
            identifiers.push(cleaned);
          }
        }
      }
      return {
        identifiers,
        detection: {
          columnIndex: -1,
          headerRowIndex: null,
          headerName: null,
          matchedBy: 'cells',
        },
      };
    }
  }

  const startRow = detection.headerRowIndex !== null ? detection.headerRowIndex + 1 : 0;
  const identifiers: string[] = [];

  for (let r = startRow; r < rows.length; r += 1) {
    const raw = rows[r]?.[detection.columnIndex] ?? '';
    const cleaned = raw.replace(INVISIBLE_RE, '').trim();
    if (cleaned.length > 0) {
      identifiers.push(cleaned);
    }
  }

  return { identifiers, detection };
}

/**
 * Parse RFC 4180 CSV text into a 2D array of string cells.
 * Handles quoted fields, escaped double-quotes (""), CRLF/LF/CR, and leading BOM.
 */
export function parseCsvRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  if (!text) {
    return [];
  }

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (field.length === 0) {
        inQuotes = true;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === ',') {
      row.push(field);
      field = '';
      continue;
    }

    if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i += 1;
      }
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
      continue;
    }

    if (ch === '\n') {
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
      continue;
    }

    field += ch;
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function countNonEmptyLines(text: string): number {
  if (!text) {
    return 0;
  }
  const lines = text.split(/\r\n|\r|\n/);
  let count = 0;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim().length > 0) {
      count += 1;
    }
  }
  return count;
}

/**
 * Read and extract CIN/LLPIN values from a user-selected file in the browser.
 * Dynamically imports SheetJS (installed from cdn.sheetjs.com) only for .xls/.xlsx files.
 */
export async function extractIdsFromFile(file: File): Promise<FileExtractionResult> {
  const extension = getExtension(file.name);
  if (!extension) {
    throw new FileUploadError(
      'WRONG_TYPE',
      `Unsupported file type for "${file.name}". Upload a .txt, .csv, .xls, or .xlsx file.`,
    );
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new FileUploadError(
      'TOO_LARGE',
      `"${file.name}" exceeds the 5 MB limit. Split it into smaller files and try again.`,
    );
  }

  if (file.size === 0) {
    throw new FileUploadError(
      'EMPTY_FILE',
      `"${file.name}" is empty. Upload a file containing CIN or LLPIN identifiers.`,
    );
  }

  if (extension === '.txt') {
    let content: string;
    try {
      content = await file.text();
    } catch {
      throw new FileUploadError(
        'UNREADABLE',
        `Unable to read "${file.name}". The file may be corrupt or inaccessible.`,
      );
    }

    const lineCount = countNonEmptyLines(content);
    if (lineCount === 0) {
      throw new FileUploadError(
        'EMPTY_FILE',
        `"${file.name}" has no identifiers. Add one CIN or LLPIN per line and try again.`,
      );
    }

    return {
      fileName: file.name,
      extension,
      text: content,
      lineCount,
    };
  }

  if (extension === '.csv') {
    let content: string;
    try {
      content = await file.text();
    } catch {
      throw new FileUploadError(
        'UNREADABLE',
        `Unable to read "${file.name}". The file may be corrupt or inaccessible.`,
      );
    }

    if (!content.trim()) {
      throw new FileUploadError(
        'EMPTY_FILE',
        `"${file.name}" is empty. Upload a CSV containing a CIN or LLPIN column.`,
      );
    }

    const rows = parseCsvRows(content);
    const { identifiers, detection } = extractIdentifiersFromRows(rows);

    if (detection && identifiers.length > 0) {
      return {
        fileName: file.name,
        extension,
        text: identifiers.join('\n'),
        lineCount: identifiers.length,
        columnName: detection.headerName,
        columnMatchedBy: detection.matchedBy,
      };
    }

    // No header or recognisable ID column found — fall back to reading all non-empty cells
    const allCells = extractAllNonEmptyCells(rows);
    if (allCells.length === 0) {
      throw new FileUploadError(
        'EMPTY_FILE',
        `"${file.name}" contains no non-empty cells.`,
      );
    }

    return {
      fileName: file.name,
      extension,
      text: allCells.join('\n'),
      lineCount: allCells.length,
      columnName: null,
      columnMatchedBy: 'all-cells',
    };
  }

  // .xls / .xlsx — lazy-load SheetJS only when needed
  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    throw new FileUploadError(
      'UNREADABLE',
      `Unable to read "${file.name}". Please choose the file again.`,
    );
  }

  // Validate spreadsheet binary signature so corrupt/misnamed text files are rejected cleanly
  // (SheetJS otherwise falls back to treating arbitrary bytes as a single-column text sheet).
  const bytes = new Uint8Array(buffer);
  const isZip =
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07);
  const isOle2 =
    bytes.length >= 8 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0 &&
    bytes[4] === 0xa1 &&
    bytes[5] === 0xb1 &&
    bytes[6] === 0x1a &&
    bytes[7] === 0xe1;
  const isBiff =
    bytes.length >= 4 &&
    bytes[0] === 0x09 &&
    (bytes[1] === 0x00 || bytes[1] === 0x02 || bytes[1] === 0x04 || bytes[1] === 0x08);

  if (extension === '.xlsx' && !isZip) {
    throw new FileUploadError(
      'UNREADABLE',
      `"${file.name}" is not a valid .xlsx workbook. Check the file and try again.`,
    );
  }
  if (extension === '.xls' && !isOle2 && !isBiff) {
    // Allow Excel 2003 SpreadsheetML XML saved with .xls extension
    const head = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, 128)).trimStart();
    if (!head.startsWith('<?xml') && !head.toLowerCase().startsWith('<workbook')) {
      throw new FileUploadError(
        'UNREADABLE',
        `"${file.name}" is not a valid .xls workbook. Check the file and try again.`,
      );
    }
  }

  let XLSX: typeof import('xlsx');
  try {
    XLSX = await import('xlsx');
  } catch {
    throw new FileUploadError(
      'UNREADABLE',
      'Could not load the spreadsheet reader. Please refresh the page and try again.',
    );
  }

  let workbook: import('xlsx').WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: 'array' });
  } catch {
    throw new FileUploadError(
      'UNREADABLE',
      `"${file.name}" could not be opened as a spreadsheet. Make sure it is a valid, unprotected .xls or .xlsx file.`,
    );
  }

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new FileUploadError(
      'EMPTY_FILE',
      `"${file.name}" does not contain any worksheets.`,
    );
  }

  // Prefer the first sheet with a header/content match; otherwise fall back to first single-column sheet with data
  let fallbackResult: FileExtractionResult | null = null;
  let sawAnyData = false;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) {
      continue;
    }

    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: false,
      defval: '',
      blankrows: false,
    });

    const rows: string[][] = rawRows.map((row) =>
      Array.isArray(row) ? row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))) : [],
    );

    if (rows.length === 0) {
      continue;
    }
    sawAnyData = true;

    const { identifiers, detection } = extractIdentifiersFromRows(rows);
    if (detection && identifiers.length > 0) {
      const result: FileExtractionResult = {
        fileName: file.name,
        extension,
        text: identifiers.join('\n'),
        lineCount: identifiers.length,
        sheetName,
        columnName: detection.headerName,
        columnMatchedBy: detection.matchedBy,
      };

      if (
        detection.matchedBy === 'header' ||
        detection.matchedBy === 'content' ||
        detection.matchedBy === 'cells'
      ) {
        return result;
      }

      if (!fallbackResult) {
        fallbackResult = result;
      }
      continue;
    }

    // No header or recognisable ID column on this sheet — keep all non-empty cells as last-resort fallback
    if (!fallbackResult) {
      const allCells = extractAllNonEmptyCells(rows);
      if (allCells.length > 0) {
        fallbackResult = {
          fileName: file.name,
          extension,
          text: allCells.join('\n'),
          lineCount: allCells.length,
          sheetName,
          columnName: null,
          columnMatchedBy: 'all-cells',
        };
      }
    }
  }

  if (fallbackResult) {
    return fallbackResult;
  }

  if (!sawAnyData) {
    throw new FileUploadError(
      'EMPTY_FILE',
      `"${file.name}" has no data rows. Add CIN or LLPIN identifiers and try again.`,
    );
  }

  throw new FileUploadError(
    'NO_DATA',
    `Could not find a CIN or LLPIN column in "${file.name}". Name the column "CIN" or "LLPIN", or put identifiers in a single column.`,
  );
}
