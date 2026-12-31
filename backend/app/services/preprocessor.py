"""Boundary-first, linear-time input preprocessor for CIN/LLPIN batches.

Mirrors frontend/src/engine/preprocessor.ts.
"""

from dataclasses import dataclass
import re

from app.schemas.checker import DiagnosticMessage, ParseMode, PreprocessedChunk

MAX_BATCH_LINES = 10_000
MAX_LINE_LENGTH = 4_096

CIN_SEGMENT_BOUNDARIES: frozenset[int] = frozenset({0, 1, 6, 8, 12, 15, 21})

# Precompiled linear-time regexes (zero nested quantifiers)
LINE_SPLIT_RE = re.compile(r"\r\n|\r|\n")
INVISIBLE_RE = re.compile(r"[\u200B-\u200D\uFEFF\u00AD]")
UNICODE_SPACE_RE = re.compile(r"[\u00A0\u2000-\u200A\u202F\u3000]")
UNICODE_DASH_RE = re.compile(r"[\u2010-\u2015\u2212]")
WHITESPACE_SPLIT_RE = re.compile(r"\s+")
PREFIX_LABEL_RE = re.compile(r"^(?:CIN|LLPIN)(?:\s*:\s*|\s+-\s*)(.+)$", re.IGNORECASE)
HYPHEN_SPACED_LLPIN_RE = re.compile(r"\b([A-Z]{3})\s*-\s*([0-9]{4})\b")
STANDALONE_CIN_RE = re.compile(r"^[A-Z0-9]{21}$")
STANDALONE_LLPIN_RE = re.compile(r"^[A-Z]{3}-?[0-9]{4}$")
ALL_ALNUM_RE = re.compile(r"^[A-Z0-9]+$")
THREE_LETTERS_RE = re.compile(r"^[A-Z]{3}$")
FOUR_DIGITS_RE = re.compile(r"^[0-9]{4}$")


class BatchLimitError(ValueError):
    """Raised when a batch exceeds MAX_BATCH_LINES."""


@dataclass
class PreprocessBatchResult:
    total_lines: int
    chunks: list[PreprocessedChunk]


def _is_standalone_id(token: str) -> bool:
    return bool(STANDALONE_CIN_RE.match(token) or STANDALONE_LLPIN_RE.match(token))


def _make_rejected_chunk(
    line_number: int,
    original_input: str,
    error: DiagnosticMessage,
    warnings: list[DiagnosticMessage] | None = None,
    suggested_candidate: str | None = None,
) -> PreprocessedChunk:
    return PreprocessedChunk(
        line_number=line_number,
        original_input=original_input,
        candidate=original_input,
        parse_status="REJECTED",
        warnings=list(warnings) if warnings else [],
        errors=[error],
        suggested_candidate=suggested_candidate,
        skip_validation=True,
    )


def _process_line(
    line_number: int,
    raw_chunk: str,
    parse_mode: ParseMode,
    line_warnings: list[DiagnosticMessage],
) -> PreprocessedChunk | None:
    original_input = raw_chunk.strip()
    if not original_input:
        return None

    base_warnings = list(line_warnings)
    working = original_input

    # Strip optional leading CIN:/LLPIN:/CIN - labels in non-strict modes
    if parse_mode != "strict":
        label_match = PREFIX_LABEL_RE.match(working)
        if label_match:
            working = label_match.group(1).strip()
            base_warnings.append(
                DiagnosticMessage(
                    code="PREFIX_LABEL_IGNORED",
                    message="Leading CIN/LLPIN label prefix was stripped before validation.",
                    segment="prefix",
                )
            )

    if not working:
        return None

    working = working.upper()

    # In non-strict modes, tighten hyphen-spaced LLPINs first
    tightened_tokens: set[str] = set()
    if parse_mode != "strict":

        def _tighten(match: re.Match[str]) -> str:
            tightened = f"{match.group(1)}-{match.group(2)}"
            if match.group(0) != tightened:
                tightened_tokens.add(tightened)
            return tightened

        working = HYPHEN_SPACED_LLPIN_RE.sub(_tighten, working)

    tokens = [tok for tok in WHITESPACE_SPLIT_RE.split(working) if tok]
    if not tokens:
        return None

    # Single-token path
    if len(tokens) == 1:
        token = tokens[0]
        warnings = list(base_warnings)
        was_tightened = token in tightened_tokens
        if was_tightened:
            warnings.append(
                DiagnosticMessage(
                    code="FORMATTING_SPACES_REMOVED",
                    message="Formatting spaces around hyphen were removed.",
                    segment="whitespace",
                )
            )
        return PreprocessedChunk(
            line_number=line_number,
            original_input=original_input,
            candidate=token,
            parse_status="RECONSTRUCTED" if was_tightened else "CLEAN",
            warnings=warnings,
            errors=[],
            suggested_candidate=None,
            skip_validation=False,
        )

    # Multi-token path: reject lines containing standalone IDs (one identifier per line; never split or merge)
    standalone_count = sum(1 for tok in tokens if _is_standalone_id(tok))
    if standalone_count > 0:
        if standalone_count >= 2:
            return _make_rejected_chunk(
                line_number,
                original_input,
                DiagnosticMessage(
                    code="MULTIPLE_IDENTIFIERS_PER_LINE",
                    message="Multiple identifiers found on one line. Enter only one CIN or LLPIN per line.",
                    segment="line",
                ),
                base_warnings,
            )
        return _make_rejected_chunk(
            line_number,
            original_input,
            DiagnosticMessage(
                code="UNEXPECTED_EXTRA_TOKENS",
                message="Extra text found alongside an identifier. Enter only one CIN or LLPIN per line.",
                segment="line",
            ),
            base_warnings,
        )

    # Remaining multi-token line (no standalone ID token): 3-mode reconstruction for a single spaced ID
    if parse_mode == "strict":
        return _make_rejected_chunk(
            line_number,
            original_input,
            DiagnosticMessage(
                code="INTERNAL_WHITESPACE_REJECTED",
                message="Internal spaces are not allowed in strict parse mode.",
                segment="whitespace",
            ),
            base_warnings,
        )

    joined = "".join(tokens)
    is_all_alnum = bool(ALL_ALNUM_RE.match(joined))
    is_arbitrary_21 = is_all_alnum and len(joined) == 21

    all_on_cin_boundaries = False
    if is_arbitrary_21:
        offset = 0
        all_on_cin_boundaries = True
        for tok in tokens:
            offset += len(tok)
            if offset not in CIN_SEGMENT_BOUNDARIES:
                all_on_cin_boundaries = False
                break

    is_spaced_llpin = (
        len(tokens) == 2
        and bool(THREE_LETTERS_RE.match(tokens[0]))
        and bool(FOUR_DIGITS_RE.match(tokens[1]))
    )

    if all_on_cin_boundaries:
        return PreprocessedChunk(
            line_number=line_number,
            original_input=original_input,
            candidate=joined,
            parse_status="RECONSTRUCTED",
            warnings=[
                *base_warnings,
                DiagnosticMessage(
                    code="FORMATTING_SPACES_REMOVED",
                    message="Spaces aligned to CIN logical segment boundaries were removed.",
                    segment="whitespace",
                ),
            ],
            errors=[],
            suggested_candidate=None,
            skip_validation=False,
        )

    if is_spaced_llpin:
        suggested = f"{tokens[0]}-{tokens[1]}"
        return PreprocessedChunk(
            line_number=line_number,
            original_input=original_input,
            candidate=original_input,
            parse_status="AMBIGUOUS",
            warnings=base_warnings,
            errors=[
                DiagnosticMessage(
                    code="AMBIGUOUS_SPACED_LLPIN",
                    message=f"Ambiguous space-separated LLPIN '{original_input}'. Use '{suggested}'.",
                    segment="whitespace",
                )
            ],
            suggested_candidate=suggested,
            skip_validation=True,
        )

    if is_arbitrary_21:
        return PreprocessedChunk(
            line_number=line_number,
            original_input=original_input,
            candidate=original_input,
            parse_status="AMBIGUOUS",
            warnings=base_warnings,
            errors=[
                DiagnosticMessage(
                    code="AMBIGUOUS_OCR_SPACING",
                    message=(
                        "Spaces do not fall on standard CIN segment boundaries (1/5/2/4/3/6). "
                        f"Review candidate '{joined}'."
                    ),
                    segment="whitespace",
                )
            ],
            suggested_candidate=joined,
            skip_validation=True,
        )

    return _make_rejected_chunk(
        line_number,
        original_input,
        DiagnosticMessage(
            code="UNRECOGNISED_MULTI_TOKEN",
            message="Multiple space-separated tokens could not be reconstructed into a valid CIN or LLPIN.",
            segment="whitespace",
        ),
        base_warnings,
    )


def preprocess_input(
    raw_text: str,
    parse_mode: ParseMode = "conservative",
) -> PreprocessBatchResult:
    """Parse, clean, and segment raw multiline CIN/LLPIN input text."""
    if not raw_text:
        return PreprocessBatchResult(total_lines=0, chunks=[])

    lines = LINE_SPLIT_RE.split(raw_text)

    non_empty_lines = 0
    for line in lines:
        if line.strip():
            non_empty_lines += 1
            if non_empty_lines > MAX_BATCH_LINES:
                raise BatchLimitError(
                    f"Batch exceeds maximum limit of {MAX_BATCH_LINES:,} non-empty lines."
                )

    chunks: list[PreprocessedChunk] = []

    for idx, raw_line in enumerate(lines):
        line_number = idx + 1
        if not raw_line.strip():
            continue

        if len(raw_line) > MAX_LINE_LENGTH:
            chunks.append(
                _make_rejected_chunk(
                    line_number,
                    f"{raw_line[:64]}...",
                    DiagnosticMessage(
                        code="LINE_TOO_LONG",
                        message=(
                            f"Line length ({len(raw_line)}) exceeds maximum allowed limit of "
                            f"{MAX_LINE_LENGTH} characters."
                        ),
                        segment="line",
                    ),
                )
            )
            continue

        line_warnings: list[DiagnosticMessage] = []
        clean_line = raw_line

        if INVISIBLE_RE.search(clean_line):
            if parse_mode == "strict":
                chunks.append(
                    _make_rejected_chunk(
                        line_number,
                        raw_line.strip(),
                        DiagnosticMessage(
                            code="UNICODE_INVISIBLE_REJECTED",
                            message=(
                                "Line contains invisible Unicode control characters, "
                                "which are rejected in strict mode."
                            ),
                            segment="unicode",
                        ),
                    )
                )
                continue
            clean_line = INVISIBLE_RE.sub("", clean_line)
            line_warnings.append(
                DiagnosticMessage(
                    code="UNICODE_INVISIBLE_STRIPPED",
                    message="Invisible Unicode control characters were stripped.",
                    segment="unicode",
                )
            )

        if UNICODE_SPACE_RE.search(clean_line):
            clean_line = UNICODE_SPACE_RE.sub(" ", clean_line)
            line_warnings.append(
                DiagnosticMessage(
                    code="UNICODE_SPACE_NORMALISED",
                    message="Unicode whitespace characters were normalised to ASCII space.",
                    segment="unicode",
                )
            )

        if parse_mode != "strict" and UNICODE_DASH_RE.search(clean_line):
            clean_line = UNICODE_DASH_RE.sub("-", clean_line)
            line_warnings.append(
                DiagnosticMessage(
                    code="UNICODE_DASH_NORMALISED",
                    message="Unicode dash characters were normalised to ASCII hyphen (-).",
                    segment="unicode",
                )
            )

        # Strictly one identifier per line (no intra-line splitting)
        processed = _process_line(line_number, clean_line, parse_mode, line_warnings)
        if processed is not None:
            chunks.append(processed)

    return PreprocessBatchResult(total_lines=non_empty_lines, chunks=chunks)
