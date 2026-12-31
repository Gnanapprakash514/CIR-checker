import { describe, expect, it } from 'vitest';

import { checkBatch } from '../engine/validator';
import { buildCsv, CSV_HEADERS, sanitizeCsvCell } from './exportCsv';

describe('sanitizeCsvCell', () => {
  it.each([
    [
      '=HYPERLINK("https://evil.example","click")',
      `"'=HYPERLINK(""https://evil.example"",""click"")"`,
    ],
    ['+cmd|/C calc', "'+cmd|/C calc"],
    ['-1+1', "'-1+1"],
    ['@SUM(1+1)', "'@SUM(1+1)"],
    ['\t=1+1', "'\t=1+1"],
    ['\r=1+1', '"\'\r=1+1"'],
    ['  =SUM(A1:A2)', "'  =SUM(A1:A2)"],
  ])('prefixes formula-triggering cell %j with single quote', (input, expected) => {
    expect(sanitizeCsvCell(input)).toBe(expected);
  });

  it('escapes commas, quotes, and newlines per RFC 4180', () => {
    expect(sanitizeCsvCell('Maharashtra, "West"')).toBe('"Maharashtra, ""West"""');
    expect(sanitizeCsvCell('line1\nline2')).toBe('"line1\nline2"');
    expect(sanitizeCsvCell(null)).toBe('');
    expect(sanitizeCsvCell(undefined)).toBe('');
    expect(sanitizeCsvCell(1973)).toBe('1973');
  });
});

describe('buildCsv', () => {
  it('writes exact headers, populates CIN columns, and leaves CIN columns empty for LLPINs', () => {
    const batch = checkBatch(
      ['L17110MH1973PLC019786', 'AAA-1234', '=HYPERLINK("http://x")'].join('\n'),
      { currentYear: 2026 },
    );
    const csv = buildCsv(batch.results);
    const lines = csv.split('\r\n');

    expect(lines[0]).toBe(CSV_HEADERS.join(','));
    expect(lines).toHaveLength(4);

    // Valid CIN row
    expect(lines[1]).toContain('L17110MH1973PLC019786');
    expect(lines[1]).toContain('Listed');
    expect(lines[1]).toContain('17110');
    expect(lines[1]).toContain('Maharashtra (MH)');
    expect(lines[1]).toContain('1973');
    expect(lines[1]).toContain('Public Limited Company');
    expect(lines[1]).toContain('019786');

    // Valid LLPIN row: CIN-only columns (indices 7..12) must be empty
    const llpinCols = lines[2].split(',');
    expect(llpinCols[2]).toBe('AAA-1234');
    expect(llpinCols[3]).toBe('LLP');
    expect(llpinCols.slice(7, 13)).toEqual(['', '', '', '', '', '']);

    // Formula-injection row is neutralized with leading single quote
    expect(lines[3]).toContain("'=HYPERLINK(");
  });
});
