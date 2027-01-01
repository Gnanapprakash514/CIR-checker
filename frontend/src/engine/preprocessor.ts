import type {
  DiagnosticMessage,
  ParseMode,
  PreprocessedChunk,
} from '../types/checker';

export const MAX_BATCH_LINES = 10_000;
export const MAX_LINE_LENGTH = 4_096;

const CIN_SEGMENT_BOUNDARIES: ReadonlySet<number> = new Set([0, 1, 6, 8, 12, 15, 21]);

// Linear-time regexes (zero nested quantifiers)
const LINE_SPLIT_RE = /\r\n|\r|\n/;
const INVISIBLE_RE = /[\u200B-\u200D\uFEFF\u00AD]/g;
const UNICODE_SPACE_RE = /[\u00A0\u2000-\u200A\u202F\u3000]/g;
const UNICODE_DASH_RE = /[\u2010-\u2015\u2212]/g;
const WHITESPACE_SPLIT_RE = /\s+/;
const PREFIX_LABEL_RE = /^(?:CIN|CPIN|LLPIN)(?:\s*:\s*|\s+-\s*)(.+)$/i;
const HYPHEN_SPACED_LLPIN_RE = /\b([A-Z]{3})\s*-\s*([0-9]{4})\b/g;
const STANDALONE_CIN_RE = /^[A-Z0-9]{21}$/;
const STANDALONE_LLPIN_RE = /^[A-Z]{3}-?[0-9]{4}$/;
const ALL_ALNUM_RE = /^[A-Z0-9]+$/;
const THREE_LETTERS_RE = /^[A-Z]{3}$/;
const FOUR_DIGITS_RE = /^[0-9]{4}$/;

export class NotImplementedError extends Error {
  constructor(message = 'Not implemented.') {
    super(message);
    this.name = 'NotImplementedError';
  }
}

export class BatchLimitError extends Error {
  public readonly code = 'BATCH_LIMIT_EXCEEDED';

  constructor(message: string) {
    super(message);
    this.name = 'BatchLimitError';
  }
}

export interface PreprocessBatchResult {
  totalLines: number;
  chunks: PreprocessedChunk[];
}

function isStandaloneId(token: string): boolean {
  return STANDALONE_CIN_RE.test(token) || STANDALONE_LLPIN_RE.test(token);
}

function makeRejectedChunk(
  lineNumber: number,
  originalInput: string,
  error: DiagnosticMessage,
  warnings: DiagnosticMessage[] = [],
  suggestedCandidate: string | null = null,
): PreprocessedChunk {
  return {
    line_number: lineNumber,
    original_input: originalInput,
    candidate: originalInput,
    parse_status: 'REJECTED',
    warnings,
    errors: [error],
    suggested_candidate: suggestedCandidate,
    skip_validation: true,
  };
}

function processLine(
  lineNumber: number,
  rawChunk: string,
  parseMode: ParseMode,
  lineWarnings: DiagnosticMessage[],
): PreprocessedChunk | null {
  const originalInput = rawChunk.trim();
  if (!originalInput) {
    return null;
  }

  const baseWarnings: DiagnosticMessage[] = [...lineWarnings];
  let working = originalInput;

  // Strip optional leading CIN:/CPIN:/LLPIN: (or - ) labels in non-strict modes
  if (parseMode !== 'strict') {
    const labelMatch = PREFIX_LABEL_RE.exec(working);
    if (labelMatch) {
      working = labelMatch[1].trim();
      baseWarnings.push({
        code: 'PREFIX_LABEL_IGNORED',
        message: 'Leading CIN/CPIN/LLPIN label prefix was stripped before validation.',
        segment: 'prefix',
      });
    }
  }

  if (!working) {
    return null;
  }

  // Uppercase for pattern inspection
  working = working.toUpperCase();

  // In non-strict modes, tighten hyphen-spaced LLPINs first
  const tightenedTokens = new Set<string>();
  if (parseMode !== 'strict') {
    working = working.replace(
      HYPHEN_SPACED_LLPIN_RE,
      (fullMatch, prefix: string, suffix: string) => {
        const tightened = `${prefix}-${suffix}`;
        if (fullMatch !== tightened) {
          tightenedTokens.add(tightened);
        }
        return tightened;
      },
    );
  }

  const tokens = working.split(WHITESPACE_SPLIT_RE).filter((t) => t.length > 0);
  if (tokens.length === 0) {
    return null;
  }

  // Single token path
  if (tokens.length === 1) {
    const token = tokens[0];
    const warnings = [...baseWarnings];
    const wasTightened = tightenedTokens.has(token);
    if (wasTightened) {
      warnings.push({
        code: 'FORMATTING_SPACES_REMOVED',
        message: 'Formatting spaces around hyphen were removed.',
        segment: 'whitespace',
      });
    }
    return {
      line_number: lineNumber,
      original_input: originalInput,
      candidate: token,
      parse_status: wasTightened ? 'RECONSTRUCTED' : 'CLEAN',
      warnings,
      errors: [],
      suggested_candidate: null,
      skip_validation: false,
    };
  }

  // Multi-token path: reject lines containing standalone IDs (one identifier per line; never split or merge)
  const standaloneCount = tokens.filter(isStandaloneId).length;
  if (standaloneCount > 0) {
    if (standaloneCount >= 2) {
      return makeRejectedChunk(
        lineNumber,
        originalInput,
        {
          code: 'MULTIPLE_IDENTIFIERS_PER_LINE',
          message: 'Multiple identifiers found on one line. Enter only one CIN or LLPIN per line.',
          segment: 'line',
        },
        baseWarnings,
      );
    }
    return makeRejectedChunk(
      lineNumber,
      originalInput,
      {
        code: 'UNEXPECTED_EXTRA_TOKENS',
        message: 'Extra text found alongside an identifier. Enter only one CIN or LLPIN per line.',
        segment: 'line',
      },
      baseWarnings,
    );
  }

  // Remaining multi-token line (no standalone ID token): 3-mode reconstruction for a single spaced ID
  if (parseMode === 'strict') {
    return makeRejectedChunk(
      lineNumber,
      originalInput,
      {
        code: 'INTERNAL_WHITESPACE_REJECTED',
        message: 'Internal spaces are not allowed in strict parse mode.',
        segment: 'whitespace',
      },
      baseWarnings,
    );
  }

  const joined = tokens.join('');
  const isAllAlnum = ALL_ALNUM_RE.test(joined);
  const isArbitrary21 = isAllAlnum && joined.length === 21;

  let allOnCinBoundaries = false;
  if (isArbitrary21) {
    let offset = 0;
    allOnCinBoundaries = true;
    for (const tok of tokens) {
      offset += tok.length;
      if (!CIN_SEGMENT_BOUNDARIES.has(offset)) {
        allOnCinBoundaries = false;
        break;
      }
    }
  }

  const isSpacedLlpin =
    tokens.length === 2 && THREE_LETTERS_RE.test(tokens[0]) && FOUR_DIGITS_RE.test(tokens[1]);

  if (allOnCinBoundaries) {
    return {
      line_number: lineNumber,
      original_input: originalInput,
      candidate: joined,
      parse_status: 'RECONSTRUCTED',
      warnings: [
        ...baseWarnings,
        {
          code: 'FORMATTING_SPACES_REMOVED',
          message: 'Spaces aligned to CIN logical segment boundaries were removed.',
          segment: 'whitespace',
        },
      ],
      errors: [],
      suggested_candidate: null,
      skip_validation: false,
    };
  }

  if (isSpacedLlpin) {
    const suggested = `${tokens[0]}-${tokens[1]}`;
    return {
      line_number: lineNumber,
      original_input: originalInput,
      candidate: originalInput,
      parse_status: 'AMBIGUOUS',
      warnings: baseWarnings,
      errors: [
        {
          code: 'AMBIGUOUS_SPACED_LLPIN',
          message: `Ambiguous space-separated LLPIN '${originalInput}'. Use '${suggested}'.`,
          segment: 'whitespace',
        },
      ],
      suggested_candidate: suggested,
      skip_validation: true,
    };
  }

  if (isArbitrary21) {
    return {
      line_number: lineNumber,
      original_input: originalInput,
      candidate: originalInput,
      parse_status: 'AMBIGUOUS',
      warnings: baseWarnings,
      errors: [
        {
          code: 'AMBIGUOUS_OCR_SPACING',
          message:
            'Spaces do not fall on standard CIN segment boundaries (1/5/2/4/3/6). ' +
            `Review candidate '${joined}'.`,
          segment: 'whitespace',
        },
      ],
      suggested_candidate: joined,
      skip_validation: true,
    };
  }

  return makeRejectedChunk(
    lineNumber,
    originalInput,
    {
      code: 'UNRECOGNISED_MULTI_TOKEN',
      message: 'Multiple space-separated tokens could not be reconstructed into a valid CIN or LLPIN.',
      segment: 'whitespace',
    },
    baseWarnings,
  );
}

/**
 * Boundary-first, linear-time input preprocessor for CIN/LLPIN batches.
 */
export function preprocessInput(
  rawText: string,
  parseMode: ParseMode = 'conservative',
): PreprocessBatchResult {
  if (!rawText) {
    return { totalLines: 0, chunks: [] };
  }

  const lines = rawText.split(LINE_SPLIT_RE);

  // First pass guardrail: count non-empty lines without running complex regexes
  let nonEmptyLines = 0;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim().length > 0) {
      nonEmptyLines += 1;
      if (nonEmptyLines > MAX_BATCH_LINES) {
        throw new BatchLimitError(
          `Batch exceeds maximum limit of ${MAX_BATCH_LINES.toLocaleString('en-US')} non-empty lines.`,
        );
      }
    }
  }

  const chunks: PreprocessedChunk[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const lineNumber = i + 1;

    // Skip blank/whitespace-only lines silently while preserving exact 1-based line_number
    if (rawLine.trim().length === 0) {
      continue;
    }

    // Per-line length guardrail before any regex work
    if (rawLine.length > MAX_LINE_LENGTH) {
      chunks.push(
        makeRejectedChunk(
          lineNumber,
          `${rawLine.slice(0, 64)}...`,
          {
            code: 'LINE_TOO_LONG',
            message: `Line length (${rawLine.length}) exceeds maximum allowed limit of ${MAX_LINE_LENGTH} characters.`,
            segment: 'line',
          },
        ),
      );
      continue;
    }

    const lineWarnings: DiagnosticMessage[] = [];
    let cleanLine = rawLine;

    // Unicode hygiene: invisible control chars
    INVISIBLE_RE.lastIndex = 0;
    if (INVISIBLE_RE.test(cleanLine)) {
      if (parseMode === 'strict') {
        chunks.push(
          makeRejectedChunk(
            lineNumber,
            rawLine.trim(),
            {
              code: 'UNICODE_INVISIBLE_REJECTED',
              message: 'Line contains invisible Unicode control characters, which are rejected in strict mode.',
              segment: 'unicode',
            },
          ),
        );
        continue;
      }
      cleanLine = cleanLine.replace(INVISIBLE_RE, '');
      lineWarnings.push({
        code: 'UNICODE_INVISIBLE_STRIPPED',
        message: 'Invisible Unicode control characters were stripped.',
        segment: 'unicode',
      });
    }

    // Unicode hygiene: spaces
    UNICODE_SPACE_RE.lastIndex = 0;
    if (UNICODE_SPACE_RE.test(cleanLine)) {
      cleanLine = cleanLine.replace(UNICODE_SPACE_RE, ' ');
      lineWarnings.push({
        code: 'UNICODE_SPACE_NORMALISED',
        message: 'Unicode whitespace characters were normalised to ASCII space.',
        segment: 'unicode',
      });
    }

    // Unicode hygiene: dashes (non-strict modes only)
    if (parseMode !== 'strict') {
      UNICODE_DASH_RE.lastIndex = 0;
      if (UNICODE_DASH_RE.test(cleanLine)) {
        cleanLine = cleanLine.replace(UNICODE_DASH_RE, '-');
        lineWarnings.push({
          code: 'UNICODE_DASH_NORMALISED',
          message: 'Unicode dash characters were normalised to ASCII hyphen (-).',
          segment: 'unicode',
        });
      }
    }

    // Strictly one identifier per line (no intra-line splitting)
    const processed = processLine(lineNumber, cleanLine, parseMode, lineWarnings);
    if (processed !== null) {
      chunks.push(processed);
    }
  }

  return { totalLines: nonEmptyLines, chunks };
}
