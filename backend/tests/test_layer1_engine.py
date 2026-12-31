"""Comprehensive tests for Phase 2 Layer 1 preprocessing, validation, and /api/v1/check."""

import time

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app
from app.services.lookups import (
    COMPANY_TYPES,
    LISTED_ALLOWED_TYPES,
    NEVER_LISTABLE_TYPES,
    PRIVATE_NON_LISTABLE_TYPES,
    STATE_ROC_CODES,
)
from app.services.preprocessor import BatchLimitError, MAX_BATCH_LINES
from app.services.validator import check_batch, validate_identifier

TEST_YEAR = 2026


def test_lookup_tables_complete() -> None:
    required_codes = [
        "AN", "AP", "AR", "AS", "BR", "CH", "CT", "DD", "DL", "DN",
        "GA", "GJ", "HP", "HR", "JH", "JK", "KA", "KL", "LD", "MH",
        "ML", "MN", "MP", "MZ", "NL", "OD", "OR", "PB", "PY", "RJ",
        "SK", "TG", "TN", "TR", "TS", "UP", "UR", "UT", "WB",
        "CG", "UK", "LA", "LH",
        "PN", "TZ", "DC", "MR", "ME", "UW", "WR",
    ]
    for code in required_codes:
        assert code in STATE_ROC_CODES
    assert len(STATE_ROC_CODES) == 50

    assert set(COMPANY_TYPES.keys()) == {
        "PTC", "PLC", "OPC", "NPL", "FTC", "FLC",
        "GOI", "SGC", "GAP", "GAT", "ULL", "ULT",
    }
    assert len(LISTED_ALLOWED_TYPES) == 6
    assert len(NEVER_LISTABLE_TYPES) == 2
    assert len(PRIVATE_NON_LISTABLE_TYPES) == 4


@pytest.mark.parametrize(
    ("cin", "listing", "state_name", "type_code", "year", "reg_no"),
    [
        ("L17110MH1973PLC019786", "Listed", "Maharashtra", "PLC", 1973, "019786"),
        ("U62013MH2023PTC411571", "Unlisted", "Maharashtra", "PTC", 2023, "411571"),
        ("L74899DL1999GOI101707", "Listed", "Delhi", "GOI", 1999, "101707"),
        ("U72200KA2018PLC123456", "Unlisted", "Karnataka", "PLC", 2018, "123456"),
        ("U85100DL2020NPL123456", "Unlisted", "Delhi", "NPL", 2020, "123456"),
    ],
)
def test_valid_cins(
    cin: str, listing: str, state_name: str, type_code: str, year: int, reg_no: str
) -> None:
    res = validate_identifier(cin, current_year=TEST_YEAR)
    assert res.validation_state == "VALID_UNVERIFIED"
    assert res.entity_type == "COMPANY"
    assert res.normalised_id == cin
    assert res.cin_details is not None
    assert res.cin_details.listing_status == listing
    assert res.cin_details.state_name == state_name
    assert res.cin_details.company_type_code == type_code
    assert res.cin_details.year_of_incorporation == year
    assert res.cin_details.registration_number == reg_no


@pytest.mark.parametrize(
    ("raw", "expected", "parse_status"),
    [
        ("AAA-1234", "AAA-1234", "CLEAN"),
        ("aab5678", "AAB-5678", "CLEAN"),
        ("AAA - 1234", "AAA-1234", "RECONSTRUCTED"),
    ],
)
def test_valid_llpins_have_null_cin_details(
    raw: str, expected: str, parse_status: str
) -> None:
    res = validate_identifier(raw, current_year=TEST_YEAR)
    assert res.validation_state == "VALID_UNVERIFIED"
    assert res.entity_type == "LLP"
    assert res.normalised_id == expected
    assert res.parse_status == parse_status
    assert res.cin_details is None


@pytest.mark.parametrize(
    "code",
    ["DC", "MR", "ME", "UW", "WR", "PN", "TZ", "TG", "TS", "OR", "OD", "UK", "UT", "UR", "CG", "CT", "LA", "LH"],
)
def test_roc_codes_and_state_aliases(code: str) -> None:
    cin = f"U62013{code}2026PTC123456"
    res = validate_identifier(cin, current_year=TEST_YEAR)
    assert res.validation_state == "VALID_UNVERIFIED"
    assert res.cin_details is not None
    assert res.cin_details.state_code == code


def test_migration_and_pre_2014_opc() -> None:
    migrated = validate_identifier("L72200TG1990PLC011145", current_year=TEST_YEAR)
    assert migrated.validation_state == "VALID_UNVERIFIED"
    assert migrated.warnings == []

    opc = validate_identifier("U72900KA2010OPC012345", current_year=TEST_YEAR)
    assert opc.validation_state == "VALID_UNVERIFIED"
    assert any(w.code == "OPC_PRE_2014_WARNING" for w in opc.warnings)


def test_cross_field_rules() -> None:
    for cin in ("L72900KA2020OPC012345", "L85100DL2020NPL012345"):
        strict = validate_identifier(cin, strict_listing_mode=True, current_year=TEST_YEAR)
        relaxed = validate_identifier(cin, strict_listing_mode=False, current_year=TEST_YEAR)
        assert strict.validation_state == "INVALID"
        assert relaxed.validation_state == "INVALID"

    strict_ptc = validate_identifier(
        "L62013MH2020PTC123456", strict_listing_mode=True, current_year=TEST_YEAR
    )
    assert strict_ptc.validation_state == "INVALID"
    assert any(e.code == "LISTED_PRIVATE_NOT_ALLOWED" for e in strict_ptc.errors)

    relaxed_ptc = validate_identifier(
        "L62013MH2020PTC123456", strict_listing_mode=False, current_year=TEST_YEAR
    )
    assert relaxed_ptc.validation_state == "VALID_UNVERIFIED"
    assert any(w.code == "LEGACY_DEBT_LISTED_WARNING" for w in relaxed_ptc.warnings)


def test_zero_blocks_multi_error_ocr_and_lookalikes() -> None:
    assert "INVALID_INDUSTRY_ZERO" in [
        e.code for e in validate_identifier("U00000MH2020PTC123456", current_year=TEST_YEAR).errors
    ]
    assert "INVALID_NIC_DIVISION" in [
        e.code for e in validate_identifier("U00123MH2020PTC123456", current_year=TEST_YEAR).errors
    ]
    assert "INVALID_REG_ZERO" in [
        e.code for e in validate_identifier("U62013MH2020PTC000000", current_year=TEST_YEAR).errors
    ]
    assert "INVALID_LLPIN_ZERO_SUFFIX" in [
        e.code for e in validate_identifier("AAA-0000", current_year=TEST_YEAR).errors
    ]

    multi = validate_identifier("X67190ZZ2099XYZ000000", current_year=TEST_YEAR)
    assert multi.validation_state == "INVALID"
    assert multi.cin_details is None
    assert {
        "INVALID_LISTING_STATUS",
        "INVALID_STATE_CODE",
        "INVALID_YEAR_RANGE",
        "INVALID_COMPANY_TYPE",
        "INVALID_REG_ZERO",
    }.issubset({e.code for e in multi.errors})

    ocr = validate_identifier("U6719OTN2014PTC096978", current_year=TEST_YEAR)
    assert ocr.validation_state == "INVALID"
    assert "'O'" in ocr.errors[0].message

    assert validate_identifier("F01234", current_year=TEST_YEAR).errors[0].code == "LOOKALIKE_FCRN"
    assert (
        validate_identifier("27AABCU9603R1ZM", current_year=TEST_YEAR).errors[0].code
        == "LOOKALIKE_GSTIN"
    )
    assert validate_identifier("AABCU9603R", current_year=TEST_YEAR).errors[0].code == "LOOKALIKE_PAN"
    assert validate_identifier("01234567", current_year=TEST_YEAR).errors[0].code == "LOOKALIKE_DIN"


def test_whitespace_multi_id_and_unicode_hygiene() -> None:
    cin_spaced = validate_identifier(
        "L 17110 MH 1973 PLC 019786", parse_mode="conservative", current_year=TEST_YEAR
    )
    assert cin_spaced.validation_state == "VALID_UNVERIFIED"
    assert cin_spaced.parse_status == "RECONSTRUCTED"

    pair = check_batch("AAA-1234 BBB-5678", current_year=TEST_YEAR)
    assert pair.summary.total_lines == 1
    assert pair.summary.total_items == 1
    assert pair.summary.valid_llpin == 0
    assert pair.summary.invalid == 1
    assert pair.results[0].errors[0].code == "MULTIPLE_IDENTIFIERS_PER_LINE"

    spaced_pair = check_batch("AAA - 1234   BBB - 5678", current_year=TEST_YEAR)
    assert spaced_pair.summary.total_items == 1
    assert spaced_pair.summary.invalid == 1
    assert spaced_pair.results[0].errors[0].code == "MULTIPLE_IDENTIFIERS_PER_LINE"

    trio = check_batch("AAA1234 BBB5678 CCC9012", current_year=TEST_YEAR)
    assert trio.summary.total_items == 1
    assert trio.summary.valid_cin == 0
    assert trio.summary.valid_llpin == 0
    assert trio.summary.invalid == 1
    assert trio.results[0].errors[0].code == "MULTIPLE_IDENTIFIERS_PER_LINE"

    extra = check_batch("AAA-1234 BBB-567X", current_year=TEST_YEAR)
    assert extra.summary.total_items == 1
    assert extra.summary.invalid == 1
    assert extra.results[0].errors[0].code == "UNEXPECTED_EXTRA_TOKENS"

    for delimited in (
        "AAA-1234,BBB-5678",
        "AAA-1234;BBB-5678",
        "AAA-1234|BBB-5678",
        "AAA-1234\tBBB-5678",
    ):
        res = check_batch(delimited, current_year=TEST_YEAR)
        assert res.summary.total_lines == 1
        assert res.summary.total_items == 1
        assert res.summary.invalid == 1
        assert res.results[0].validation_state == "INVALID"

    amb_llpin = validate_identifier("AAA 1234", parse_mode="conservative", current_year=TEST_YEAR)
    assert amb_llpin.parse_status == "AMBIGUOUS"
    assert amb_llpin.suggested_candidate == "AAA-1234"

    char_cin = "L 1 7 1 1 0 M H 1 9 7 3 P L C 0 1 9 7 8 6"
    assert (
        validate_identifier(char_cin, parse_mode="conservative", current_year=TEST_YEAR).parse_status
        == "AMBIGUOUS"
    )

    uni = validate_identifier("\uFEFFAAA\u20131234\u200B", current_year=TEST_YEAR)
    assert uni.validation_state == "VALID_UNVERIFIED"
    assert uni.normalised_id == "AAA-1234"

    nbsp = validate_identifier(
        "L\u00A017110\u00A0MH\u00A01973\u00A0PLC\u00A0019786", current_year=TEST_YEAR
    )
    assert nbsp.validation_state == "VALID_UNVERIFIED"

    strict_inv = validate_identifier("AAA-1234\u200B", parse_mode="strict", current_year=TEST_YEAR)
    assert strict_inv.validation_state == "INVALID"
    assert strict_inv.errors[0].code == "UNICODE_INVISIBLE_REJECTED"


def test_deduplication_guardrails_and_performance() -> None:
    res = check_batch("aaa1234\n\n   \nAAA-1234\n", current_year=TEST_YEAR)
    assert res.rules_version == "2026.12"
    assert res.summary.total_lines == 2
    assert res.summary.duplicates == 1
    assert res.results[0].line_number == 1
    assert res.results[1].line_number == 4
    assert res.results[1].is_duplicate is True
    assert res.results[1].first_seen_line == 1

    oversized = check_batch("A" * 4100, current_year=TEST_YEAR)
    assert oversized.results[0].errors[0].code == "LINE_TOO_LONG"

    with pytest.raises(BatchLimitError):
        check_batch("\n".join(["AAA-1234"] * (MAX_BATCH_LINES + 1)), current_year=TEST_YEAR)

    samples = [
        "L17110MH1973PLC019786",
        "U62013MH2023PTC411571",
        "AAA-1234",
        "L 17110 MH 1973 PLC 019786",
        "X67190ZZ2099XYZ000000",
    ]
    payload = "\n".join(samples[i % len(samples)] for i in range(2500))
    start = time.perf_counter()
    perf_res = check_batch(payload, current_year=TEST_YEAR)
    elapsed_ms = (time.perf_counter() - start) * 1000.0
    assert perf_res.summary.total_items == 2500
    assert elapsed_ms < 250.0


@pytest.mark.asyncio
async def test_api_v1_check_endpoint() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.post(
            "/api/v1/check",
            json={
                "input_text": "L17110MH1973PLC019786\n\nAAA-1234\naaa1234",
                "parse_mode": "conservative",
                "strict_listing_mode": True,
            },
        )

    assert response.status_code == 200
    body = response.json()
    assert body["rules_version"] == "2026.12"
    assert body["summary"]["valid_cin"] == 1
    assert body["summary"]["valid_llpin"] == 2
    assert body["summary"]["duplicates"] == 1
    assert body["results"][1]["cin_details"] is None
    assert body["results"][2]["line_number"] == 4
    assert body["results"][2]["first_seen_line"] == 3


@pytest.mark.asyncio
async def test_health_endpoint() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        response = await client.get("/api/v1/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "service" in body
    assert "version" in body
