import { describe, expect, it } from 'vitest';

import {
  COMPANY_TYPES,
  LISTED_ALLOWED_TYPES,
  NEVER_LISTABLE_TYPES,
  PRIVATE_NON_LISTABLE_TYPES,
} from '../data/companyTypes';
import { STATE_ROC_CODES } from '../data/stateRocCodes';
import { BatchLimitError, MAX_BATCH_LINES } from './preprocessor';
import { checkBatch, validateIdentifier } from './validator';

const TEST_YEAR = 2026;

describe('Authoritative lookup tables', () => {
  it('contains all 50 MCA state/UT/alias/sub-state RoC codes', () => {
    const requiredCodes = [
      'AN', 'AP', 'AR', 'AS', 'BR', 'CH', 'CT', 'DD', 'DL', 'DN',
      'GA', 'GJ', 'HP', 'HR', 'JH', 'JK', 'KA', 'KL', 'LD', 'MH',
      'ML', 'MN', 'MP', 'MZ', 'NL', 'OD', 'OR', 'PB', 'PY', 'RJ',
      'SK', 'TG', 'TN', 'TR', 'TS', 'UP', 'UR', 'UT', 'WB',
      'CG', 'UK', 'LA', 'LH',
      'PN', 'TZ', 'DC', 'MR', 'ME', 'UW', 'WR',
    ];
    for (const code of requiredCodes) {
      expect(STATE_ROC_CODES[code], `missing state/RoC code ${code}`).toBeDefined();
    }
    expect(Object.keys(STATE_ROC_CODES)).toHaveLength(50);
  });

  it('contains all 12 company types partitioned across listing sets', () => {
    const expected = [
      'PTC', 'PLC', 'OPC', 'NPL', 'FTC', 'FLC',
      'GOI', 'SGC', 'GAP', 'GAT', 'ULL', 'ULT',
    ];
    expect(Object.keys(COMPANY_TYPES).sort()).toEqual([...expected].sort());
    expect(LISTED_ALLOWED_TYPES.size).toBe(6);
    expect(NEVER_LISTABLE_TYPES.size).toBe(2);
    expect(PRIVATE_NON_LISTABLE_TYPES.size).toBe(4);
  });
});

describe('Valid CINs & LLPINs', () => {
  it.each([
    ['L17110MH1973PLC019786', 'Listed', 'Maharashtra', 'PLC', 1973, '019786'],
    ['U62013MH2023PTC411571', 'Unlisted', 'Maharashtra', 'PTC', 2023, '411571'],
    ['L74899DL1999GOI101707', 'Listed', 'Delhi', 'GOI', 1999, '101707'],
    ['U72200KA2018PLC123456', 'Unlisted', 'Karnataka', 'PLC', 2018, '123456'],
    ['U85100DL2020NPL123456', 'Unlisted', 'Delhi', 'NPL', 2020, '123456'],
  ])('accepts valid CIN %s', (cin, listing, stateName, typeCode, year, regNo) => {
    const res = validateIdentifier(cin, { currentYear: TEST_YEAR });
    expect(res.validation_state).toBe('VALID_UNVERIFIED');
    expect(res.entity_type).toBe('COMPANY');
    expect(res.normalised_id).toBe(cin);
    expect(res.errors).toHaveLength(0);
    expect(res.cin_details).toEqual({
      listing_status: listing,
      industry_code: cin.slice(1, 6),
      state_code: cin.slice(6, 8),
      state_name: stateName,
      year_of_incorporation: year,
      company_type_code: typeCode,
      company_type_name: COMPANY_TYPES[typeCode].label,
      registration_number: regNo,
    });
  });

  it.each([
    ['AAA-1234', 'AAA-1234', 'CLEAN'],
    ['aab5678', 'AAB-5678', 'CLEAN'],
    ['AAA - 1234', 'AAA-1234', 'RECONSTRUCTED'],
  ])('accepts valid LLPIN %s and keeps cin_details null', (input, expected, parseStatus) => {
    const res = validateIdentifier(input, { currentYear: TEST_YEAR });
    expect(res.validation_state).toBe('VALID_UNVERIFIED');
    expect(res.entity_type).toBe('LLP');
    expect(res.normalised_id).toBe(expected);
    expect(res.parse_status).toBe(parseStatus);
    expect(res.cin_details).toBeNull();
  });

  it('rejects spaced hyphen LLPIN in strict mode', () => {
    const res = validateIdentifier('AAA - 1234', { parseMode: 'strict', currentYear: TEST_YEAR });
    expect(res.validation_state).toBe('INVALID');
    expect(res.parse_status).toBe('REJECTED');
  });

  it('supports CIN label prefix without breaking valid LLPIN starting with CIN-', () => {
    const labelled = validateIdentifier('CIN: L17110MH1973PLC019786', { currentYear: TEST_YEAR });
    expect(labelled.validation_state).toBe('VALID_UNVERIFIED');
    expect(labelled.warnings.some((w) => w.code === 'PREFIX_LABEL_IGNORED')).toBe(true);

    const llpinCin = validateIdentifier('CIN-1234', { currentYear: TEST_YEAR });
    expect(llpinCin.validation_state).toBe('VALID_UNVERIFIED');
    expect(llpinCin.entity_type).toBe('LLP');
    expect(llpinCin.normalised_id).toBe('CIN-1234');
    expect(llpinCin.warnings).toHaveLength(0);
  });
});

describe('2026 RoC codes, state aliases, migration & OPC rules', () => {
  it.each(['DC', 'MR', 'ME', 'UW', 'WR', 'PN', 'TZ'])(
    'accepts 2026 / sub-state RoC code %s',
    (code) => {
      const cin = `U62013${code}2026PTC123456`;
      const res = validateIdentifier(cin, { currentYear: TEST_YEAR });
      expect(res.validation_state).toBe('VALID_UNVERIFIED');
      expect(res.cin_details?.state_code).toBe(code);
    },
  );

  it.each(['TG', 'TS', 'OR', 'OD', 'UK', 'UT', 'UR', 'CG', 'CT', 'LA', 'LH'])(
    'accepts state alias %s',
    (code) => {
      const cin = `U62013${code}2024PTC123456`;
      const res = validateIdentifier(cin, { currentYear: TEST_YEAR });
      expect(res.validation_state).toBe('VALID_UNVERIFIED');
      expect(res.cin_details?.state_code).toBe(code);
    },
  );

  it('allows pre-bifurcation incorporation years for migrated states', () => {
    const res = validateIdentifier('L72200TG1990PLC011145', { currentYear: TEST_YEAR });
    expect(res.validation_state).toBe('VALID_UNVERIFIED');
    expect(res.warnings).toHaveLength(0);
    expect(res.cin_details?.state_name).toBe('Telangana');
  });

  it('warns on pre-2014 OPC while remaining VALID_UNVERIFIED', () => {
    const res = validateIdentifier('U72900KA2010OPC012345', { currentYear: TEST_YEAR });
    expect(res.validation_state).toBe('VALID_UNVERIFIED');
    expect(res.warnings.some((w) => w.code === 'OPC_PRE_2014_WARNING')).toBe(true);
  });
});

describe('Cross-field rules, zero-blocks, multi-error, OCR hints & lookalikes', () => {
  it.each(['L72900KA2020OPC012345', 'L85100DL2020NPL012345'])(
    'hard-rejects never-listable %s in both strict and non-strict listing modes',
    (cin) => {
      const strict = validateIdentifier(cin, { strictListingMode: true, currentYear: TEST_YEAR });
      const relaxed = validateIdentifier(cin, { strictListingMode: false, currentYear: TEST_YEAR });
      expect(strict.validation_state).toBe('INVALID');
      expect(relaxed.validation_state).toBe('INVALID');
      expect(strict.errors.some((e) => e.code === 'INVALID_LISTED_COMPANY_TYPE')).toBe(true);
    },
  );

  it('handles L + PTC according to strict_listing_mode', () => {
    const cin = 'L62013MH2020PTC123456';
    const strict = validateIdentifier(cin, { strictListingMode: true, currentYear: TEST_YEAR });
    expect(strict.validation_state).toBe('INVALID');
    expect(strict.errors.some((e) => e.code === 'LISTED_PRIVATE_NOT_ALLOWED')).toBe(true);

    const relaxed = validateIdentifier(cin, { strictListingMode: false, currentYear: TEST_YEAR });
    expect(relaxed.validation_state).toBe('VALID_UNVERIFIED');
    expect(relaxed.warnings.some((w) => w.code === 'LEGACY_DEBT_LISTED_WARNING')).toBe(true);
  });

  it('rejects all zero-blocks', () => {
    expect(
      validateIdentifier('U00000MH2020PTC123456', { currentYear: TEST_YEAR }).errors.map((e) => e.code),
    ).toContain('INVALID_INDUSTRY_ZERO');
    expect(
      validateIdentifier('U00123MH2020PTC123456', { currentYear: TEST_YEAR }).errors.map((e) => e.code),
    ).toContain('INVALID_NIC_DIVISION');
    expect(
      validateIdentifier('U62013MH2020PTC000000', { currentYear: TEST_YEAR }).errors.map((e) => e.code),
    ).toContain('INVALID_REG_ZERO');
    expect(
      validateIdentifier('AAA-0000', { currentYear: TEST_YEAR }).errors.map((e) => e.code),
    ).toContain('INVALID_LLPIN_ZERO_SUFFIX');
  });

  it('collects multiple errors in one pass and provides OCR typo hints', () => {
    const multi = validateIdentifier('X67190ZZ2099XYZ000000', { currentYear: TEST_YEAR });
    expect(multi.validation_state).toBe('INVALID');
    expect(multi.cin_details).toBeNull();
    expect(multi.errors.map((e) => e.code)).toEqual(
      expect.arrayContaining([
        'INVALID_LISTING_STATUS',
        'INVALID_STATE_CODE',
        'INVALID_YEAR_RANGE',
        'INVALID_COMPANY_TYPE',
        'INVALID_REG_ZERO',
      ]),
    );

    const ocr = validateIdentifier('U6719OTN2014PTC096978', { currentYear: TEST_YEAR });
    expect(ocr.validation_state).toBe('INVALID');
    expect(ocr.errors[0].message).toContain("'O'");
  });

  it.each([
    ['F01234', 'LOOKALIKE_FCRN'],
    ['27AABCU9603R1ZM', 'LOOKALIKE_GSTIN'],
    ['AABCU9603R', 'LOOKALIKE_PAN'],
    ['01234567', 'LOOKALIKE_DIN'],
  ])('detects lookalike %s as %s', (input, expectedCode) => {
    const res = validateIdentifier(input, { currentYear: TEST_YEAR });
    expect(res.validation_state).toBe('INVALID');
    expect(res.errors[0].code).toBe(expectedCode);
  });

  it('lists offending invalid characters', () => {
    const res = validateIdentifier('AAA@1234', { currentYear: TEST_YEAR });
    expect(res.validation_state).toBe('INVALID');
    expect(res.errors[0].code).toBe('INVALID_CHARACTERS');
    expect(res.errors[0].message).toContain('@');
  });
});

describe('Whitespace, multi-ID protection & Unicode hygiene', () => {
  it('reconstructs segment-aligned spaced CIN in conservative mode', () => {
    const res = validateIdentifier('L 17110 MH 1973 PLC 019786', {
      parseMode: 'conservative',
      currentYear: TEST_YEAR,
    });
    expect(res.validation_state).toBe('VALID_UNVERIFIED');
    expect(res.parse_status).toBe('RECONSTRUCTED');
    expect(res.normalised_id).toBe('L17110MH1973PLC019786');
    expect(res.warnings.some((w) => w.code === 'FORMATTING_SPACES_REMOVED')).toBe(true);
  });

  it('enforces one identifier per line without splitting or merging', () => {
    const pair = checkBatch('AAA-1234 BBB-5678', { currentYear: TEST_YEAR });
    expect(pair.summary.total_lines).toBe(1);
    expect(pair.summary.total_items).toBe(1);
    expect(pair.summary.valid_llpin).toBe(0);
    expect(pair.summary.invalid).toBe(1);
    expect(pair.results[0].parse_status).toBe('REJECTED');
    expect(pair.results[0].errors[0].code).toBe('MULTIPLE_IDENTIFIERS_PER_LINE');

    const spacedPair = checkBatch('AAA - 1234   BBB - 5678', { currentYear: TEST_YEAR });
    expect(spacedPair.summary.total_items).toBe(1);
    expect(spacedPair.summary.invalid).toBe(1);
    expect(spacedPair.results[0].errors[0].code).toBe('MULTIPLE_IDENTIFIERS_PER_LINE');

    const trio = checkBatch('AAA1234 BBB5678 CCC9012', { currentYear: TEST_YEAR });
    expect(trio.summary.total_items).toBe(1);
    expect(trio.summary.valid_cin).toBe(0);
    expect(trio.summary.valid_llpin).toBe(0);
    expect(trio.summary.invalid).toBe(1);
    expect(trio.results[0].errors[0].code).toBe('MULTIPLE_IDENTIFIERS_PER_LINE');

    const extra = checkBatch('AAA-1234 BBB-567X', { currentYear: TEST_YEAR });
    expect(extra.summary.total_items).toBe(1);
    expect(extra.summary.valid_llpin).toBe(0);
    expect(extra.summary.invalid).toBe(1);
    expect(extra.results[0].errors[0].code).toBe('UNEXPECTED_EXTRA_TOKENS');

    for (const delimited of [
      'AAA-1234,BBB-5678',
      'AAA-1234;BBB-5678',
      'AAA-1234|BBB-5678',
      'AAA-1234\tBBB-5678',
    ]) {
      const res = checkBatch(delimited, { currentYear: TEST_YEAR });
      expect(res.summary.total_lines).toBe(1);
      expect(res.summary.total_items).toBe(1);
      expect(res.summary.invalid).toBe(1);
      expect(res.results[0].validation_state).toBe('INVALID');
    }
  });

  it('treats hyphenless spaced LLPIN and char-by-char CIN as AMBIGUOUS in conservative mode', () => {
    const llpinCons = validateIdentifier('AAA 1234', {
      parseMode: 'conservative',
      currentYear: TEST_YEAR,
    });
    expect(llpinCons.parse_status).toBe('AMBIGUOUS');
    expect(llpinCons.validation_state).toBe('INVALID');
    expect(llpinCons.suggested_candidate).toBe('AAA-1234');

    const spacedCin = 'L 1 7 1 1 0 M H 1 9 7 3 P L C 0 1 9 7 8 6';
    const cinCons = validateIdentifier(spacedCin, {
      parseMode: 'conservative',
      currentYear: TEST_YEAR,
    });
    expect(cinCons.parse_status).toBe('AMBIGUOUS');
    expect(cinCons.validation_state).toBe('INVALID');
    expect(cinCons.suggested_candidate).toBe('L17110MH1973PLC019786');
  });

  it('handles Unicode invisible chars, NBSP, and en-dash properly', () => {
    const res = validateIdentifier('\uFEFFAAA\u20131234\u200B', {
      parseMode: 'conservative',
      currentYear: TEST_YEAR,
    });
    expect(res.validation_state).toBe('VALID_UNVERIFIED');
    expect(res.normalised_id).toBe('AAA-1234');
    const codes = res.warnings.map((w) => w.code);
    expect(codes).toContain('UNICODE_INVISIBLE_STRIPPED');
    expect(codes).toContain('UNICODE_DASH_NORMALISED');

    const nbsp = validateIdentifier('L\u00A017110\u00A0MH\u00A01973\u00A0PLC\u00A0019786', {
      parseMode: 'conservative',
      currentYear: TEST_YEAR,
    });
    expect(nbsp.validation_state).toBe('VALID_UNVERIFIED');
    expect(nbsp.warnings.some((w) => w.code === 'UNICODE_SPACE_NORMALISED')).toBe(true);

    const strictInv = validateIdentifier('AAA-1234\u200B', {
      parseMode: 'strict',
      currentYear: TEST_YEAR,
    });
    expect(strictInv.validation_state).toBe('INVALID');
    expect(strictInv.errors[0].code).toBe('UNICODE_INVISIBLE_REJECTED');
  });
});

describe('Deduplication, line numbers, guardrails & performance', () => {
  it('deduplicates canonical IDs and preserves 1-based line numbers across blank lines', () => {
    const input = 'aaa1234\n\n   \nAAA-1234\n';
    const res = checkBatch(input, { currentYear: TEST_YEAR });

    expect(res.rules_version).toBe('2026.12');
    expect(res.summary.total_lines).toBe(2);
    expect(res.summary.total_items).toBe(2);
    expect(res.summary.duplicates).toBe(1);

    expect(res.results[0].line_number).toBe(1);
    expect(res.results[0].is_duplicate).toBe(false);
    expect(res.results[0].first_seen_line).toBeNull();

    expect(res.results[1].line_number).toBe(4);
    expect(res.results[1].is_duplicate).toBe(true);
    expect(res.results[1].first_seen_line).toBe(1);
  });

  it('rejects oversized lines (> 4096 chars) without crashing', () => {
    const longLine = 'A'.repeat(4100);
    const res = checkBatch(longLine, { currentYear: TEST_YEAR });
    expect(res.results[0].validation_state).toBe('INVALID');
    expect(res.results[0].parse_status).toBe('REJECTED');
    expect(res.results[0].errors[0].code).toBe('LINE_TOO_LONG');
  });

  it('rejects batches exceeding 10,000 non-empty lines', () => {
    const huge = Array.from({ length: MAX_BATCH_LINES + 1 }, () => 'AAA-1234').join('\n');
    expect(() => checkBatch(huge, { currentYear: TEST_YEAR })).toThrow(BatchLimitError);
  });

  it('processes 2,500 lines in under 250 ms', () => {
    const sample = [
      'L17110MH1973PLC019786',
      'U62013MH2023PTC411571',
      'AAA-1234',
      'L 17110 MH 1973 PLC 019786',
      'X67190ZZ2099XYZ000000',
    ];
    const lines = Array.from({ length: 2500 }, (_, i) => sample[i % sample.length]).join('\n');

    const start = performance.now();
    const res = checkBatch(lines, { currentYear: TEST_YEAR });
    const elapsedMs = performance.now() - start;

    expect(res.summary.total_items).toBe(2500);
    expect(elapsedMs).toBeLessThan(250);
  });

  it('strips CPIN label prefix in conservative mode and rejects it in strict mode', () => {
    const conservative = checkBatch('cpin: L17110MH1973PLC019786\nCPIN - AAA-1234', {
      parseMode: 'conservative',
      currentYear: TEST_YEAR,
    });
    expect(conservative.results[0].validation_state).toBe('VALID_UNVERIFIED');
    expect(conservative.results[0].normalised_id).toBe('L17110MH1973PLC019786');
    expect(conservative.results[0].warnings.some((w) => w.code === 'PREFIX_LABEL_IGNORED')).toBe(true);
    expect(conservative.results[1].validation_state).toBe('VALID_UNVERIFIED');
    expect(conservative.results[1].normalised_id).toBe('AAA-1234');
    expect(conservative.results[1].warnings.some((w) => w.code === 'PREFIX_LABEL_IGNORED')).toBe(true);

    const strict = checkBatch('cpin: L17110MH1973PLC019786', {
      parseMode: 'strict',
      currentYear: TEST_YEAR,
    });
    expect(strict.results[0].validation_state).toBe('INVALID');
  });
});
