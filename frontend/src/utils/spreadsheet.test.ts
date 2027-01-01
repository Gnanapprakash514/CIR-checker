import { describe, expect, it } from 'vitest';

import {
  detectIdentifierColumn,
  extractIdentifiersFromRows,
  extractIdsFromFile,
  FileUploadError,
  MAX_UPLOAD_BYTES,
  parseCsvRows,
} from './spreadsheet';

describe('spreadsheet column detection', () => {
  it('detects column by exact CIN header name', () => {
    const rows = [
      ['Company Name', 'CIN', 'City'],
      ['Acme Corp', 'L17110MH1973PLC019786', 'Mumbai'],
      ['Beta Ltd', 'U62013MH2023PTC411571', 'Pune'],
    ];
    const detection = detectIdentifierColumn(rows);
    expect(detection).toEqual({
      columnIndex: 1,
      headerRowIndex: 0,
      headerName: 'CIN',
      matchedBy: 'header',
    });

    const { identifiers } = extractIdentifiersFromRows(rows);
    expect(identifiers).toEqual(['L17110MH1973PLC019786', 'U62013MH2023PTC411571']);
  });

  it('prefers CIN/LLPIN header over generic status headers', () => {
    const rows = [
      ['CIN Status', 'Corporate Identity Number', 'Remarks'],
      ['Active', 'U72900KA2020PTC123456', 'OK'],
    ];
    const detection = detectIdentifierColumn(rows);
    expect(detection?.columnIndex).toBe(1);
    expect(detection?.matchedBy).toBe('header');
  });

  it('detects header located after title rows', () => {
    const rows = [
      ['Exported Report'],
      [],
      ['Sr No', 'LLPIN Number', 'Name'],
      ['1', 'AAA-1234', 'Sample LLP'],
    ];
    const detection = detectIdentifierColumn(rows);
    expect(detection).toEqual({
      columnIndex: 1,
      headerRowIndex: 2,
      headerName: 'LLPIN Number',
      matchedBy: 'header',
    });

    const { identifiers } = extractIdentifiersFromRows(rows);
    expect(identifiers).toEqual(['AAA-1234']);
  });

  it('detects column by content when headers are missing or unrelated', () => {
    const rows = [
      ['Col A', 'Col B', 'Col C'],
      ['Row 1', 'Alpha', 'L17110MH1973PLC019786'],
      ['Row 2', 'Beta', 'AAA-1234'],
      ['Row 3', 'Gamma', 'U62013MH2023PTC411571'],
    ];
    const detection = detectIdentifierColumn(rows);
    expect(detection).toEqual({
      columnIndex: 2,
      headerRowIndex: null,
      headerName: null,
      matchedBy: 'content',
    });
  });

  it('detects content column even with leading labels and spaces', () => {
    const rows = [
      ['1', 'CIN: L17110 MH 1973 PLC 019786'],
      ['2', 'LLPIN: AAB - 5678'],
    ];
    const detection = detectIdentifierColumn(rows);
    expect(detection?.columnIndex).toBe(1);
    expect(detection?.matchedBy).toBe('content');
  });

  it('falls back to column 0 for single-column tables with no header or pattern match', () => {
    const rows = [['not-an-id'], ['another-value']];
    const detection = detectIdentifierColumn(rows);
    expect(detection).toEqual({
      columnIndex: 0,
      headerRowIndex: null,
      headerName: null,
      matchedBy: 'single-column',
    });
  });

  it('returns null for empty tables or multi-column tables with no identifiable column', () => {
    expect(detectIdentifierColumn([])).toBeNull();
    expect(detectIdentifierColumn([['', '  '], ['']])).toBeNull();
    expect(
      detectIdentifierColumn([
        ['Name', 'City'],
        ['Acme', 'Delhi'],
      ]),
    ).toBeNull();
  });

  it('skips blank cells inside the extracted column', () => {
    const rows = [
      ['Name', 'CIN / LLPIN'],
      ['One', 'AAA-1234'],
      ['Two', '   '],
      ['Three', 'L17110MH1973PLC019786'],
    ];
    const { identifiers } = extractIdentifiersFromRows(rows);
    expect(identifiers).toEqual(['AAA-1234', 'L17110MH1973PLC019786']);
  });

  it('collects matching CIN/LLPIN cells across multiple columns when no header exists', () => {
    const rows = [
      ['L17110MH1973PLC019786', 'Acme Corp', 'AAA-1234'],
      ['U62013MH2023PTC411571', 'Beta Ltd', 'AAB-5678'],
    ];
    const { identifiers, detection } = extractIdentifiersFromRows(rows);
    expect(detection?.matchedBy).toBe('cells');
    expect(identifiers).toEqual([
      'L17110MH1973PLC019786',
      'AAA-1234',
      'U62013MH2023PTC411571',
      'AAB-5678',
    ]);
  });

  it('falls back to all non-empty cells in a headerless CSV with no pattern matches', async () => {
    const csv = 'INVALID-1,BAD-2\nFOO-3,BAR-4\n';
    const file = new File([csv], 'raw.csv', { type: 'text/csv' });
    const result = await extractIdsFromFile(file);
    expect(result.columnMatchedBy).toBe('all-cells');
    expect(result.lineCount).toBe(4);
    expect(result.text).toBe('INVALID-1\nBAD-2\nFOO-3\nBAR-4');
  });
});

describe('CSV parsing', () => {
  it('parses quoted fields, escaped quotes, BOM, and CRLF line endings', () => {
    const csv = '\uFEFF"Company, Name","CIN"\r\n"Acme ""India"" Ltd","L17110MH1973PLC019786"\r\n"Beta LLP","AAA-1234"';
    const rows = parseCsvRows(csv);
    expect(rows).toEqual([
      ['Company, Name', 'CIN'],
      ['Acme "India" Ltd', 'L17110MH1973PLC019786'],
      ['Beta LLP', 'AAA-1234'],
    ]);
  });

  it('returns empty array for empty input', () => {
    expect(parseCsvRows('')).toEqual([]);
  });
});

describe('extractIdsFromFile validation', () => {
  it('rejects unsupported file extensions', async () => {
    const file = new File(['hello'], 'notes.pdf', { type: 'application/pdf' });
    await expect(extractIdsFromFile(file)).rejects.toMatchObject({
      name: 'FileUploadError',
      code: 'WRONG_TYPE',
    });
  });

  it('rejects files larger than 5 MB', async () => {
    const oversized = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    const file = new File([oversized], 'big.txt', { type: 'text/plain' });
    await expect(extractIdsFromFile(file)).rejects.toMatchObject({
      name: 'FileUploadError',
      code: 'TOO_LARGE',
    });
  });

  it('rejects empty files', async () => {
    const file = new File([], 'empty.csv', { type: 'text/csv' });
    await expect(extractIdsFromFile(file)).rejects.toMatchObject({
      name: 'FileUploadError',
      code: 'EMPTY_FILE',
    });
  });

  it('rejects whitespace-only .txt files', async () => {
    const file = new File(['   \n\t\n  '], 'blank.txt', { type: 'text/plain' });
    await expect(extractIdsFromFile(file)).rejects.toThrow(FileUploadError);
  });

  it('extracts CIN column from a .csv file', async () => {
    const csv = 'Name,CIN\nAcme,L17110MH1973PLC019786\nBeta,AAA-1234\n';
    const file = new File([csv], 'companies.csv', { type: 'text/csv' });
    const result = await extractIdsFromFile(file);
    expect(result.extension).toBe('.csv');
    expect(result.lineCount).toBe(2);
    expect(result.columnName).toBe('CIN');
    expect(result.columnMatchedBy).toBe('header');
    expect(result.text).toBe('L17110MH1973PLC019786\nAAA-1234');
  });

  it('rejects an unreadable/corrupt .xlsx file with a clear error', async () => {
    const file = new File(['not a valid excel zip'], 'corrupt.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    await expect(extractIdsFromFile(file)).rejects.toMatchObject({
      name: 'FileUploadError',
      code: 'UNREADABLE',
    });
  });
});
