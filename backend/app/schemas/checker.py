"""Shared Pydantic v2 schemas mirroring frontend/src/types/checker.ts."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

ParseMode = Literal["strict", "conservative"]
EntityType = Literal["COMPANY", "LLP"]
ValidationState = Literal["VALID_UNVERIFIED", "INVALID"]
ParseStatus = Literal["CLEAN", "RECONSTRUCTED", "AMBIGUOUS", "REJECTED"]
ListingStatusLabel = Literal["Listed", "Unlisted"]

RULES_VERSION: Literal["2026.12"] = "2026.12"


class CamelModel(BaseModel):
    """Base model that serializes to camelCase."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
    )


class DiagnosticMessage(BaseModel):
    code: str
    message: str
    segment: str | None = None


class CinDetails(BaseModel):
    listing_status: ListingStatusLabel
    industry_code: str
    state_code: str
    state_name: str
    year_of_incorporation: int
    company_type_code: str
    company_type_name: str
    registration_number: str


class CheckItemResult(BaseModel):
    line_number: int
    original_input: str
    normalised_id: str | None = None
    entity_type: EntityType | None = None
    validation_state: ValidationState
    parse_status: ParseStatus
    is_duplicate: bool = False
    first_seen_line: int | None = None
    cin_details: CinDetails | None = None
    warnings: list[DiagnosticMessage] = Field(default_factory=list)
    errors: list[DiagnosticMessage] = Field(default_factory=list)
    suggested_candidate: str | None = None


class BatchSummary(BaseModel):
    total_lines: int = 0
    total_items: int = 0
    valid_cin: int = 0
    valid_llpin: int = 0
    valid_with_warnings: int = 0
    ambiguous: int = 0
    invalid: int = 0
    duplicates: int = 0


class CheckBatchRequest(BaseModel):
    input_text: str = Field(
        ...,
        description="Raw multiline text containing one CIN/LLPIN identifier per line.",
    )
    parse_mode: ParseMode = Field(
        default="conservative",
        description="Preprocessing strictness mode.",
    )
    strict_listing_mode: bool = Field(
        default=True,
        description="When true, L + private company types are rejected as INVALID.",
    )


class CheckBatchResponse(BaseModel):
    parse_mode: ParseMode
    strict_listing_mode: bool
    rules_version: Literal["2026.12"] = RULES_VERSION
    summary: BatchSummary
    results: list[CheckItemResult]


class PreprocessedChunk(BaseModel):
    line_number: int
    original_input: str
    candidate: str
    parse_status: ParseStatus
    warnings: list[DiagnosticMessage] = Field(default_factory=list)
    errors: list[DiagnosticMessage] = Field(default_factory=list)
    suggested_candidate: str | None = None
    skip_validation: bool = False


class HealthResponse(CamelModel):
    status: Literal["ok"] = "ok"
    service: str
    version: str
    environment: str


class ApiErrorResponse(CamelModel):
    code: str
    message: str
    status: int
    detail: str | None = None
