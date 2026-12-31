"""Layer 1 CIN/LLPIN structural and semantic validator and batch runner.

Mirrors frontend/src/engine/validator.ts.
"""

from datetime import datetime
import re

from app.schemas.checker import (
    BatchSummary,
    CheckBatchResponse,
    CheckItemResult,
    CinDetails,
    DiagnosticMessage,
    ParseMode,
    PreprocessedChunk,
    RULES_VERSION,
)
from app.services.lookups import (
    COMPANY_TYPES,
    NEVER_LISTABLE_TYPES,
    PRIVATE_NON_LISTABLE_TYPES,
    STATE_ROC_CODES,
)
from app.services.preprocessor import preprocess_input

# Precompiled linear-time anchored regexes
ALLOWED_CHARS_RE = re.compile(r"^[A-Z0-9-]+$")
FCRN_RE = re.compile(r"^F[0-9]{5}$")
GSTIN_RE = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")
PAN_RE = re.compile(r"^[A-Z]{5}[0-9]{4}[A-Z]$")
DIN_DPIN_RE = re.compile(r"^[0-9]{8}$")
LLPIN_HYPHEN_FORMAT_RE = re.compile(r"^[A-Z0-9]{3}-[A-Z0-9]{4}$")
LETTERS_ONLY_RE = re.compile(r"^[A-Z]+$")
DIGITS_ONLY_RE = re.compile(r"^[0-9]+$")


def _find_offending_characters(value: str) -> list[str]:
    seen: list[str] = []
    seen_set: set[str] = set()
    for ch in value:
        code = ord(ch)
        if not ((65 <= code <= 90) or (48 <= code <= 57) or code == 45):
            if ch not in seen_set:
                seen_set.add(ch)
                seen.append(ch)
    return seen


def _build_ocr_hint(segment_value: str) -> str:
    hints: list[str] = []
    if "O" in segment_value:
        hints.append("'O' may be a typo for '0'")
    if "I" in segment_value:
        hints.append("'I' may be a typo for '1'")
    if "L" in segment_value:
        hints.append("'L' may be a typo for '1'")
    return f" (OCR hint: {', '.join(hints)})" if hints else ""


def _invalid_result(
    chunk: PreprocessedChunk,
    warnings: list[DiagnosticMessage],
    errors: list[DiagnosticMessage],
    *,
    parse_status_override: str | None = None,
) -> CheckItemResult:
    return CheckItemResult(
        line_number=chunk.line_number,
        original_input=chunk.original_input,
        normalised_id=None,
        entity_type=None,
        validation_state="INVALID",
        parse_status=parse_status_override or chunk.parse_status,  # type: ignore[arg-type]
        is_duplicate=False,
        first_seen_line=None,
        cin_details=None,
        warnings=warnings,
        errors=errors,
        suggested_candidate=chunk.suggested_candidate,
    )


def _evaluate_chunk(
    chunk: PreprocessedChunk,
    strict_listing_mode: bool,
    current_year: int,
) -> CheckItemResult:
    warnings = list(chunk.warnings)
    errors = list(chunk.errors)

    if chunk.skip_validation:
        return _invalid_result(chunk, warnings, errors)

    candidate = chunk.candidate.upper()

    # 1. Character check (only A-Z, 0-9, -)
    if not ALLOWED_CHARS_RE.match(candidate):
        offending = _find_offending_characters(candidate)
        formatted = ", ".join(repr(c) for c in offending)
        errors.append(
            DiagnosticMessage(
                code="INVALID_CHARACTERS",
                message=(
                    f"Contains invalid character(s): {formatted}. "
                    "Only A-Z, 0-9, and '-' are allowed."
                ),
                segment="characters",
            )
        )
        return _invalid_result(chunk, warnings, errors, parse_status_override="REJECTED")

    # 2. Lookalike detection (before generic length error)
    if FCRN_RE.match(candidate):
        errors.append(
            DiagnosticMessage(
                code="LOOKALIKE_FCRN",
                message=(
                    "Input matches a Foreign Company Registration Number (FCRN, "
                    "format F + 5 digits), not a CIN or LLPIN."
                ),
                segment="lookalike",
            )
        )
        return _invalid_result(chunk, warnings, errors)

    if GSTIN_RE.match(candidate):
        errors.append(
            DiagnosticMessage(
                code="LOOKALIKE_GSTIN",
                message="Input matches a 15-character GSTIN, not a CIN or LLPIN.",
                segment="lookalike",
            )
        )
        return _invalid_result(chunk, warnings, errors)

    if PAN_RE.match(candidate):
        errors.append(
            DiagnosticMessage(
                code="LOOKALIKE_PAN",
                message="Input matches a 10-character PAN, not a CIN or LLPIN.",
                segment="lookalike",
            )
        )
        return _invalid_result(chunk, warnings, errors)

    if DIN_DPIN_RE.match(candidate):
        errors.append(
            DiagnosticMessage(
                code="LOOKALIKE_DIN",
                message=(
                    "Input matches an 8-digit DIN/DPIN (Director/Partner "
                    "Identification Number), not a CIN or LLPIN."
                ),
                segment="lookalike",
            )
        )
        return _invalid_result(chunk, warnings, errors)

    # 3. Length router on hyphen-stripped string
    compact = candidate.replace("-", "")
    has_hyphen = "-" in candidate

    if len(compact) == 7:
        if has_hyphen and not LLPIN_HYPHEN_FORMAT_RE.match(candidate):
            errors.append(
                DiagnosticMessage(
                    code="INVALID_LLPIN_HYPHEN",
                    message=(
                        "LLPIN hyphen must appear strictly between positions 3 and 4 "
                        "(format AAA-1234)."
                    ),
                    segment="hyphen",
                )
            )

        prefix = compact[:3]
        suffix = compact[3:7]

        if not LETTERS_ONLY_RE.match(prefix):
            errors.append(
                DiagnosticMessage(
                    code="INVALID_LLPIN_PREFIX",
                    message=f"LLPIN prefix '{prefix}' (positions 1–3) must contain letters A–Z only.",
                    segment="prefix",
                )
            )

        if not DIGITS_ONLY_RE.match(suffix):
            errors.append(
                DiagnosticMessage(
                    code="INVALID_LLPIN_SUFFIX",
                    message=(
                        f"LLPIN suffix '{suffix}' (positions 4–7) must contain digits 0–9 only."
                        f"{_build_ocr_hint(suffix)}"
                    ),
                    segment="suffix",
                )
            )
        elif suffix == "0000":
            errors.append(
                DiagnosticMessage(
                    code="INVALID_LLPIN_ZERO_SUFFIX",
                    message="LLPIN suffix cannot be '0000'.",
                    segment="suffix",
                )
            )

        if errors:
            return _invalid_result(chunk, warnings, errors)

        return CheckItemResult(
            line_number=chunk.line_number,
            original_input=chunk.original_input,
            normalised_id=f"{prefix}-{suffix}",
            entity_type="LLP",
            validation_state="VALID_UNVERIFIED",
            parse_status=chunk.parse_status,
            is_duplicate=False,
            first_seen_line=None,
            cin_details=None,  # MUST be None for LLPIN
            warnings=warnings,
            errors=[],
            suggested_candidate=None,
        )

    if len(compact) == 21:
        if has_hyphen:
            errors.append(
                DiagnosticMessage(
                    code="CIN_HYPHEN_NOT_ALLOWED",
                    message="CIN must not contain hyphens.",
                    segment="hyphen",
                )
            )

        listing_char = compact[0]
        industry_code = compact[1:6]
        state_code = compact[6:8]
        year_str = compact[8:12]
        company_type_code = compact[12:15]
        reg_number = compact[15:21]

        # 1. Listing status
        listing_valid = listing_char in ("L", "U")
        if not listing_valid:
            errors.append(
                DiagnosticMessage(
                    code="INVALID_LISTING_STATUS",
                    message=f"Position 1 '{listing_char}' must be 'L' (Listed) or 'U' (Unlisted).",
                    segment="listing_status",
                )
            )

        # 2. Industry code (5 digits, not 00000, NIC division 01-99)
        if not DIGITS_ONLY_RE.match(industry_code):
            errors.append(
                DiagnosticMessage(
                    code="INVALID_INDUSTRY_CODE",
                    message=(
                        f"Industry code '{industry_code}' (positions 2–6) must contain 5 digits."
                        f"{_build_ocr_hint(industry_code)}"
                    ),
                    segment="industry_code",
                )
            )
        elif industry_code == "00000":
            errors.append(
                DiagnosticMessage(
                    code="INVALID_INDUSTRY_ZERO",
                    message="Industry code cannot be '00000'.",
                    segment="industry_code",
                )
            )
        elif industry_code[:2] == "00":
            errors.append(
                DiagnosticMessage(
                    code="INVALID_NIC_DIVISION",
                    message=(
                        f"NIC division '{industry_code[:2]}' (positions 2–3) "
                        "must be between 01 and 99."
                    ),
                    segment="industry_code",
                )
            )

        # 3. State / RoC code
        state_name = STATE_ROC_CODES.get(state_code)
        if state_name is None:
            errors.append(
                DiagnosticMessage(
                    code="INVALID_STATE_CODE",
                    message=(
                        f"State/RoC code '{state_code}' (positions 7–8) "
                        "is not a recognised MCA code."
                    ),
                    segment="state_code",
                )
            )

        # 4. Year of incorporation (4 digits, 1850 <= year <= current_year)
        year_valid = False
        year_num = 0
        if not DIGITS_ONLY_RE.match(year_str):
            errors.append(
                DiagnosticMessage(
                    code="INVALID_YEAR_FORMAT",
                    message=(
                        f"Year of incorporation '{year_str}' (positions 9–12) must contain 4 digits."
                        f"{_build_ocr_hint(year_str)}"
                    ),
                    segment="year_of_incorporation",
                )
            )
        else:
            year_num = int(year_str)
            if year_num < 1850 or year_num > current_year:
                errors.append(
                    DiagnosticMessage(
                        code="INVALID_YEAR_RANGE",
                        message=(
                            f"Year of incorporation '{year_str}' must be between "
                            f"1850 and {current_year}."
                        ),
                        segment="year_of_incorporation",
                    )
                )
            else:
                year_valid = True

        # 5. Company type code
        company_type_name = COMPANY_TYPES.get(company_type_code)
        company_type_valid = company_type_name is not None
        if not company_type_valid:
            errors.append(
                DiagnosticMessage(
                    code="INVALID_COMPANY_TYPE",
                    message=(
                        f"Company type code '{company_type_code}' (positions 13–15) "
                        "is not a recognised MCA code."
                    ),
                    segment="company_type_code",
                )
            )

        # 6. Registration number (6 digits, not 000000)
        if not DIGITS_ONLY_RE.match(reg_number):
            errors.append(
                DiagnosticMessage(
                    code="INVALID_REG_NUMBER",
                    message=(
                        f"Registration number '{reg_number}' (positions 16–21) must contain 6 digits."
                        f"{_build_ocr_hint(reg_number)}"
                    ),
                    segment="registration_number",
                )
            )
        elif reg_number == "000000":
            errors.append(
                DiagnosticMessage(
                    code="INVALID_REG_ZERO",
                    message="Registration number cannot be '000000'.",
                    segment="registration_number",
                )
            )

        # Cross-field semantic rules (when listing & company type segments are valid)
        if listing_valid and company_type_valid:
            if listing_char == "L" and company_type_code in NEVER_LISTABLE_TYPES:
                errors.append(
                    DiagnosticMessage(
                        code="INVALID_LISTED_COMPANY_TYPE",
                        message=(
                            f"Company type '{company_type_code}' ({company_type_name}) "
                            "can never be Listed ('L')."
                        ),
                        segment="cross_field",
                    )
                )
            elif listing_char == "L" and company_type_code in PRIVATE_NON_LISTABLE_TYPES:
                if strict_listing_mode:
                    errors.append(
                        DiagnosticMessage(
                            code="LISTED_PRIVATE_NOT_ALLOWED",
                            message=(
                                f"Listed ('L') with private company type '{company_type_code}' "
                                "is rejected in strict listing mode. Disable strict listing mode "
                                "to allow legacy debt-listed entities with a warning."
                            ),
                            segment="cross_field",
                        )
                    )
                else:
                    warnings.append(
                        DiagnosticMessage(
                            code="LEGACY_DEBT_LISTED_WARNING",
                            message=(
                                f"Listed ('L') with private company type '{company_type_code}' "
                                "is only valid for legacy debt-listed entities."
                            ),
                            segment="cross_field",
                        )
                    )

        # Pre-2014 OPC warning (valid only if converted from older company)
        if company_type_valid and company_type_code == "OPC" and year_valid and year_num < 2014:
            warnings.append(
                DiagnosticMessage(
                    code="OPC_PRE_2014_WARNING",
                    message=(
                        f"One Person Company (OPC) with incorporation year {year_num} precedes "
                        "the 2014 OPC framework; valid only if converted from an older company."
                    ),
                    segment="cross_field",
                )
            )

        if errors:
            return _invalid_result(chunk, warnings, errors)

        assert state_name is not None
        assert company_type_name is not None

        cin_details = CinDetails(
            listing_status="Listed" if listing_char == "L" else "Unlisted",
            industry_code=industry_code,
            state_code=state_code,
            state_name=state_name,
            year_of_incorporation=year_num,
            company_type_code=company_type_code,
            company_type_name=company_type_name,
            registration_number=reg_number,
        )

        return CheckItemResult(
            line_number=chunk.line_number,
            original_input=chunk.original_input,
            normalised_id=compact,
            entity_type="COMPANY",
            validation_state="VALID_UNVERIFIED",
            parse_status=chunk.parse_status,
            is_duplicate=False,
            first_seen_line=None,
            cin_details=cin_details,
            warnings=warnings,
            errors=[],
            suggested_candidate=None,
        )

    errors.append(
        DiagnosticMessage(
            code="INVALID_LENGTH",
            message=(
                f"Unexpected length of {len(compact)} character(s). "
                "Expected 21 characters (CIN) or 7 characters (LLPIN)."
            ),
            segment="length",
        )
    )
    return _invalid_result(chunk, warnings, errors)


def check_batch(
    input_text: str,
    *,
    parse_mode: ParseMode = "conservative",
    strict_listing_mode: bool = True,
    current_year: int | None = None,
) -> CheckBatchResponse:
    """Run Layer 1 preprocessing, validation, and deduplication on raw text."""
    year = current_year if current_year is not None else datetime.now().year
    preprocessed = preprocess_input(input_text, parse_mode=parse_mode)

    seen_lines: dict[str, int] = {}
    results: list[CheckItemResult] = []
    summary = BatchSummary(total_lines=preprocessed.total_lines)

    for chunk in preprocessed.chunks:
        item = _evaluate_chunk(chunk, strict_listing_mode, year)

        if item.normalised_id is not None:
            first_line = seen_lines.get(item.normalised_id)
            if first_line is not None:
                item.is_duplicate = True
                item.first_seen_line = first_line
                summary.duplicates += 1
            else:
                seen_lines[item.normalised_id] = item.line_number

        summary.total_items += 1
        if item.validation_state == "VALID_UNVERIFIED":
            if item.entity_type == "COMPANY":
                summary.valid_cin += 1
            elif item.entity_type == "LLP":
                summary.valid_llpin += 1
            if item.warnings:
                summary.valid_with_warnings += 1
        else:
            summary.invalid += 1

        if item.parse_status == "AMBIGUOUS":
            summary.ambiguous += 1

        results.append(item)

    return CheckBatchResponse(
        parse_mode=parse_mode,
        strict_listing_mode=strict_listing_mode,
        rules_version=RULES_VERSION,
        summary=summary,
        results=results,
    )


def validate_identifier(
    raw_input: str,
    *,
    parse_mode: ParseMode = "conservative",
    strict_listing_mode: bool = True,
    current_year: int | None = None,
) -> CheckItemResult:
    """Convenience helper to validate a single CIN or LLPIN string."""
    response = check_batch(
        raw_input,
        parse_mode=parse_mode,
        strict_listing_mode=strict_listing_mode,
        current_year=current_year,
    )
    if not response.results:
        return CheckItemResult(
            line_number=1,
            original_input=raw_input,
            normalised_id=None,
            entity_type=None,
            validation_state="INVALID",
            parse_status="REJECTED",
            is_duplicate=False,
            first_seen_line=None,
            cin_details=None,
            warnings=[],
            errors=[
                DiagnosticMessage(
                    code="EMPTY_INPUT",
                    message="Input is empty.",
                    segment="line",
                )
            ],
            suggested_candidate=None,
        )
    return response.results[0]
