import {
  COMPANY_TYPES,
  NEVER_LISTABLE_TYPES,
  PRIVATE_NON_LISTABLE_TYPES,
} from '../data/companyTypes';
import { STATE_ROC_CODES } from '../data/stateRocCodes';
import {
  RULES_VERSION,
  type BatchSummary,
  type CheckBatchResponse,
  type CheckItemResult,
  type CheckOptions,
  type CinDetails,
  type DiagnosticMessage,
  type ParseMode,
  type PreprocessedChunk,
} from '../types/checker';
import { preprocessInput } from './preprocessor';

// Linear-time anchored regexes
const ALLOWED_CHARS_RE = /^[A-Z0-9-]+$/;
const FCRN_RE = /^F[0-9]{5}$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const DIN_DPIN_RE = /^[0-9]{8}$/;
const LLPIN_HYPHEN_FORMAT_RE = /^[A-Z0-9]{3}-[A-Z0-9]{4}$/;
const LETTERS_ONLY_RE = /^[A-Z]+$/;
const DIGITS_ONLY_RE = /^[0-9]+$/;

function findOffendingCharacters(value: string): string[] {
  const seen = new Set<string>();
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    const code = ch.charCodeAt(0);
    const isUpper = code >= 65 && code <= 90;
    const isDigit = code >= 48 && code <= 57;
    const isHyphen = code === 45;
    if (!isUpper && !isDigit && !isHyphen) {
      seen.add(ch);
    }
  }
  return Array.from(seen);
}

function buildOcrHint(segmentValue: string): string {
  const hints: string[] = [];
  if (segmentValue.includes('O')) {
    hints.push("'O' may be a typo for '0'");
  }
  if (segmentValue.includes('I')) {
    hints.push("'I' may be a typo for '1'");
  }
  if (segmentValue.includes('L')) {
    hints.push("'L' may be a typo for '1'");
  }
  return hints.length > 0 ? ` (OCR hint: ${hints.join(', ')})` : '';
}

function evaluateChunk(
  chunk: PreprocessedChunk,
  strictListingMode: boolean,
  currentYear: number,
): CheckItemResult {
  const baseWarnings = [...chunk.warnings];
  const baseErrors = [...chunk.errors];

  // If preprocessor already flagged chunk as terminal (AMBIGUOUS, LINE_TOO_LONG, strict rejection)
  if (chunk.skip_validation) {
    return {
      line_number: chunk.line_number,
      original_input: chunk.original_input,
      normalised_id: null,
      entity_type: null,
      validation_state: 'INVALID',
      parse_status: chunk.parse_status,
      is_duplicate: false,
      first_seen_line: null,
      cin_details: null,
      warnings: baseWarnings,
      errors: baseErrors,
      suggested_candidate: chunk.suggested_candidate,
    };
  }

  const candidate = chunk.candidate.toUpperCase();
  const warnings: DiagnosticMessage[] = [...baseWarnings];
  const errors: DiagnosticMessage[] = [...baseErrors];

  // 1. Character check (only A-Z, 0-9, -)
  if (!ALLOWED_CHARS_RE.test(candidate)) {
    const offending = findOffendingCharacters(candidate);
    errors.push({
      code: 'INVALID_CHARACTERS',
      message: `Contains invalid character(s): ${offending.map((c) => JSON.stringify(c)).join(', ')}. Only A-Z, 0-9, and '-' are allowed.`,
      segment: 'characters',
    });
    return {
      line_number: chunk.line_number,
      original_input: chunk.original_input,
      normalised_id: null,
      entity_type: null,
      validation_state: 'INVALID',
      parse_status: 'REJECTED',
      is_duplicate: false,
      first_seen_line: null,
      cin_details: null,
      warnings,
      errors,
      suggested_candidate: null,
    };
  }

  // 2. Lookalike detection (before generic length error)
  if (FCRN_RE.test(candidate)) {
    errors.push({
      code: 'LOOKALIKE_FCRN',
      message:
        'Input matches a Foreign Company Registration Number (FCRN, format F + 5 digits), not a CIN or LLPIN.',
      segment: 'lookalike',
    });
    return {
      line_number: chunk.line_number,
      original_input: chunk.original_input,
      normalised_id: null,
      entity_type: null,
      validation_state: 'INVALID',
      parse_status: chunk.parse_status,
      is_duplicate: false,
      first_seen_line: null,
      cin_details: null,
      warnings,
      errors,
      suggested_candidate: null,
    };
  }

  if (GSTIN_RE.test(candidate)) {
    errors.push({
      code: 'LOOKALIKE_GSTIN',
      message: 'Input matches a 15-character GSTIN, not a CIN or LLPIN.',
      segment: 'lookalike',
    });
    return {
      line_number: chunk.line_number,
      original_input: chunk.original_input,
      normalised_id: null,
      entity_type: null,
      validation_state: 'INVALID',
      parse_status: chunk.parse_status,
      is_duplicate: false,
      first_seen_line: null,
      cin_details: null,
      warnings,
      errors,
      suggested_candidate: null,
    };
  }

  if (PAN_RE.test(candidate)) {
    errors.push({
      code: 'LOOKALIKE_PAN',
      message: 'Input matches a 10-character PAN, not a CIN or LLPIN.',
      segment: 'lookalike',
    });
    return {
      line_number: chunk.line_number,
      original_input: chunk.original_input,
      normalised_id: null,
      entity_type: null,
      validation_state: 'INVALID',
      parse_status: chunk.parse_status,
      is_duplicate: false,
      first_seen_line: null,
      cin_details: null,
      warnings,
      errors,
      suggested_candidate: null,
    };
  }

  if (DIN_DPIN_RE.test(candidate)) {
    errors.push({
      code: 'LOOKALIKE_DIN',
      message:
        'Input matches an 8-digit DIN/DPIN (Director/Partner Identification Number), not a CIN or LLPIN.',
      segment: 'lookalike',
    });
    return {
      line_number: chunk.line_number,
      original_input: chunk.original_input,
      normalised_id: null,
      entity_type: null,
      validation_state: 'INVALID',
      parse_status: chunk.parse_status,
      is_duplicate: false,
      first_seen_line: null,
      cin_details: null,
      warnings,
      errors,
      suggested_candidate: null,
    };
  }

  // 3. Length router on hyphen-stripped string
  const compact = candidate.replace(/-/g, '');
  const hasHyphen = candidate.includes('-');

  if (compact.length === 7) {
    // LLPIN validation
    if (hasHyphen && !LLPIN_HYPHEN_FORMAT_RE.test(candidate)) {
      errors.push({
        code: 'INVALID_LLPIN_HYPHEN',
        message: 'LLPIN hyphen must appear strictly between positions 3 and 4 (format AAA-1234).',
        segment: 'hyphen',
      });
    }

    const prefix = compact.slice(0, 3);
    const suffix = compact.slice(3, 7);

    if (!LETTERS_ONLY_RE.test(prefix)) {
      errors.push({
        code: 'INVALID_LLPIN_PREFIX',
        message: `LLPIN prefix '${prefix}' (positions 1–3) must contain letters A–Z only.`,
        segment: 'prefix',
      });
    }

    if (!DIGITS_ONLY_RE.test(suffix)) {
      errors.push({
        code: 'INVALID_LLPIN_SUFFIX',
        message: `LLPIN suffix '${suffix}' (positions 4–7) must contain digits 0–9 only.${buildOcrHint(suffix)}`,
        segment: 'suffix',
      });
    } else if (suffix === '0000') {
      errors.push({
        code: 'INVALID_LLPIN_ZERO_SUFFIX',
        message: "LLPIN suffix cannot be '0000'.",
        segment: 'suffix',
      });
    }

    if (errors.length > 0) {
      return {
        line_number: chunk.line_number,
        original_input: chunk.original_input,
        normalised_id: null,
        entity_type: null,
        validation_state: 'INVALID',
        parse_status: chunk.parse_status,
        is_duplicate: false,
        first_seen_line: null,
        cin_details: null,
        warnings,
        errors,
        suggested_candidate: null,
      };
    }

    return {
      line_number: chunk.line_number,
      original_input: chunk.original_input,
      normalised_id: `${prefix}-${suffix}`,
      entity_type: 'LLP',
      validation_state: 'VALID_UNVERIFIED',
      parse_status: chunk.parse_status,
      is_duplicate: false,
      first_seen_line: null,
      cin_details: null, // MUST be null for LLPIN
      warnings,
      errors: [],
      suggested_candidate: null,
    };
  }

  if (compact.length === 21) {
    // CIN validation (all 6 segments checked in a single pass)
    if (hasHyphen) {
      errors.push({
        code: 'CIN_HYPHEN_NOT_ALLOWED',
        message: 'CIN must not contain hyphens.',
        segment: 'hyphen',
      });
    }

    const listingChar = compact[0];
    const industryCode = compact.slice(1, 6);
    const stateCode = compact.slice(6, 8);
    const yearStr = compact.slice(8, 12);
    const companyTypeCode = compact.slice(12, 15);
    const regNumber = compact.slice(15, 21);

    // 1. Listing status
    const listingValid = listingChar === 'L' || listingChar === 'U';
    if (!listingValid) {
      errors.push({
        code: 'INVALID_LISTING_STATUS',
        message: `Position 1 '${listingChar}' must be 'L' (Listed) or 'U' (Unlisted).`,
        segment: 'listing_status',
      });
    }

    // 2. Industry code (5 digits, not 00000, NIC division 01-99)
    if (!DIGITS_ONLY_RE.test(industryCode)) {
      errors.push({
        code: 'INVALID_INDUSTRY_CODE',
        message: `Industry code '${industryCode}' (positions 2–6) must contain 5 digits.${buildOcrHint(industryCode)}`,
        segment: 'industry_code',
      });
    } else if (industryCode === '00000') {
      errors.push({
        code: 'INVALID_INDUSTRY_ZERO',
        message: "Industry code cannot be '00000'.",
        segment: 'industry_code',
      });
    } else if (industryCode.slice(0, 2) === '00') {
      errors.push({
        code: 'INVALID_NIC_DIVISION',
        message: `NIC division '${industryCode.slice(0, 2)}' (positions 2–3) must be between 01 and 99.`,
        segment: 'industry_code',
      });
    }

    // 3. State / RoC code
    const stateEntry = STATE_ROC_CODES[stateCode];
    if (!stateEntry) {
      errors.push({
        code: 'INVALID_STATE_CODE',
        message: `State/RoC code '${stateCode}' (positions 7–8) is not a recognised MCA code.`,
        segment: 'state_code',
      });
    }

    // 4. Year of incorporation (4 digits, 1850 <= year <= currentYear)
    let yearValid = false;
    let yearNum = 0;
    if (!DIGITS_ONLY_RE.test(yearStr)) {
      errors.push({
        code: 'INVALID_YEAR_FORMAT',
        message: `Year of incorporation '${yearStr}' (positions 9–12) must contain 4 digits.${buildOcrHint(yearStr)}`,
        segment: 'year_of_incorporation',
      });
    } else {
      yearNum = Number.parseInt(yearStr, 10);
      if (yearNum < 1850 || yearNum > currentYear) {
        errors.push({
          code: 'INVALID_YEAR_RANGE',
          message: `Year of incorporation '${yearStr}' must be between 1850 and ${currentYear}.`,
          segment: 'year_of_incorporation',
        });
      } else {
        yearValid = true;
      }
    }

    // 5. Company type code
    const companyTypeEntry = COMPANY_TYPES[companyTypeCode];
    const companyTypeValid = Boolean(companyTypeEntry);
    if (!companyTypeValid) {
      errors.push({
        code: 'INVALID_COMPANY_TYPE',
        message: `Company type code '${companyTypeCode}' (positions 13–15) is not a recognised MCA code.`,
        segment: 'company_type_code',
      });
    }

    // 6. Registration number (6 digits, not 000000)
    if (!DIGITS_ONLY_RE.test(regNumber)) {
      errors.push({
        code: 'INVALID_REG_NUMBER',
        message: `Registration number '${regNumber}' (positions 16–21) must contain 6 digits.${buildOcrHint(regNumber)}`,
        segment: 'registration_number',
      });
    } else if (regNumber === '000000') {
      errors.push({
        code: 'INVALID_REG_ZERO',
        message: "Registration number cannot be '000000'.",
        segment: 'registration_number',
      });
    }

    // Cross-field semantic rules (run when listing & company type segments are valid)
    if (listingValid && companyTypeValid) {
      if (listingChar === 'L' && NEVER_LISTABLE_TYPES.has(companyTypeCode)) {
        errors.push({
          code: 'INVALID_LISTED_COMPANY_TYPE',
          message: `Company type '${companyTypeCode}' (${companyTypeEntry.label}) can never be Listed ('L').`,
          segment: 'cross_field',
        });
      } else if (listingChar === 'L' && PRIVATE_NON_LISTABLE_TYPES.has(companyTypeCode)) {
        if (strictListingMode) {
          errors.push({
            code: 'LISTED_PRIVATE_NOT_ALLOWED',
            message:
              `Listed ('L') with private company type '${companyTypeCode}' is rejected in strict listing mode. ` +
              'Disable strict listing mode to allow legacy debt-listed entities with a warning.',
            segment: 'cross_field',
          });
        } else {
          warnings.push({
            code: 'LEGACY_DEBT_LISTED_WARNING',
            message:
              `Listed ('L') with private company type '${companyTypeCode}' is only valid for legacy debt-listed entities.`,
            segment: 'cross_field',
          });
        }
      }
    }

    // Pre-2014 OPC warning (valid only if converted from an older company)
    if (companyTypeValid && companyTypeCode === 'OPC' && yearValid && yearNum < 2014) {
      warnings.push({
        code: 'OPC_PRE_2014_WARNING',
        message:
          `One Person Company (OPC) with incorporation year ${yearNum} precedes the 2014 OPC framework; ` +
          'valid only if converted from an older company.',
        segment: 'cross_field',
      });
    }

    // Migration/bifurcation safety: state codes like TG/TS/CT/CG/JH/UR/UT/UK/LH/LA
    // are intentionally accepted with incorporation years preceding state creation.

    if (errors.length > 0) {
      return {
        line_number: chunk.line_number,
        original_input: chunk.original_input,
        normalised_id: null,
        entity_type: null,
        validation_state: 'INVALID',
        parse_status: chunk.parse_status,
        is_duplicate: false,
        first_seen_line: null,
        cin_details: null, // MUST be null for invalid entries
        warnings,
        errors,
        suggested_candidate: null,
      };
    }

    const cinDetails: CinDetails = {
      listing_status: listingChar === 'L' ? 'Listed' : 'Unlisted',
      industry_code: industryCode,
      state_code: stateCode,
      state_name: stateEntry.stateName,
      year_of_incorporation: yearNum,
      company_type_code: companyTypeCode,
      company_type_name: companyTypeEntry.label,
      registration_number: regNumber,
    };

    return {
      line_number: chunk.line_number,
      original_input: chunk.original_input,
      normalised_id: compact,
      entity_type: 'COMPANY',
      validation_state: 'VALID_UNVERIFIED',
      parse_status: chunk.parse_status,
      is_duplicate: false,
      first_seen_line: null,
      cin_details: cinDetails,
      warnings,
      errors: [],
      suggested_candidate: null,
    };
  }

  // Generic length error
  errors.push({
    code: 'INVALID_LENGTH',
    message: `Unexpected length of ${compact.length} character(s). Expected 21 characters (CIN) or 7 characters (LLPIN).`,
    segment: 'length',
  });

  return {
    line_number: chunk.line_number,
    original_input: chunk.original_input,
    normalised_id: null,
    entity_type: null,
    validation_state: 'INVALID',
    parse_status: chunk.parse_status,
    is_duplicate: false,
    first_seen_line: null,
    cin_details: null,
    warnings,
    errors,
    suggested_candidate: null,
  };
}

/**
 * Run Layer 1 preprocessing, structural/semantic validation, and deduplication
 * on a batch of CIN/LLPIN input lines (works 100% offline in TypeScript).
 */
export function checkBatch(inputText: string, options: CheckOptions = {}): CheckBatchResponse {
  const parseMode: ParseMode = options.parseMode ?? 'conservative';
  const strictListingMode = options.strictListingMode ?? true;
  const currentYear = options.currentYear ?? new Date().getFullYear();

  const { totalLines, chunks } = preprocessInput(inputText, parseMode);
  const seenLines = new Map<string, number>();
  const results: CheckItemResult[] = [];

  const summary: BatchSummary = {
    total_lines: totalLines,
    total_items: 0,
    valid_cin: 0,
    valid_llpin: 0,
    valid_with_warnings: 0,
    ambiguous: 0,
    invalid: 0,
    duplicates: 0,
  };

  for (let i = 0; i < chunks.length; i += 1) {
    const item = evaluateChunk(chunks[i], strictListingMode, currentYear);

    if (item.normalised_id !== null) {
      const firstLine = seenLines.get(item.normalised_id);
      if (firstLine !== undefined) {
        item.is_duplicate = true;
        item.first_seen_line = firstLine;
        summary.duplicates += 1;
      } else {
        seenLines.set(item.normalised_id, item.line_number);
      }
    }

    summary.total_items += 1;
    if (item.validation_state === 'VALID_UNVERIFIED') {
      if (item.entity_type === 'COMPANY') {
        summary.valid_cin += 1;
      } else if (item.entity_type === 'LLP') {
        summary.valid_llpin += 1;
      }
      if (item.warnings.length > 0) {
        summary.valid_with_warnings += 1;
      }
    } else {
      summary.invalid += 1;
    }

    if (item.parse_status === 'AMBIGUOUS') {
      summary.ambiguous += 1;
    }

    results.push(item);
  }

  return {
    parse_mode: parseMode,
    strict_listing_mode: strictListingMode,
    rules_version: RULES_VERSION,
    summary,
    results,
  };
}

/**
 * Convenience helper to validate a single CIN or LLPIN string.
 */
export function validateIdentifier(rawInput: string, options: CheckOptions = {}): CheckItemResult {
  const response = checkBatch(rawInput, options);
  if (response.results.length === 0) {
    return {
      line_number: 1,
      original_input: rawInput,
      normalised_id: null,
      entity_type: null,
      validation_state: 'INVALID',
      parse_status: 'REJECTED',
      is_duplicate: false,
      first_seen_line: null,
      cin_details: null,
      warnings: [],
      errors: [
        {
          code: 'EMPTY_INPUT',
          message: 'Input is empty.',
          segment: 'line',
        },
      ],
      suggested_candidate: null,
    };
  }
  return response.results[0];
}
