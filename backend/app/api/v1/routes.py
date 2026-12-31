"""API v1 routes for the FileSure CIN & LLPIN Checker."""

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse

from app.core.config import Settings, get_settings
from app.schemas.checker import (
    ApiErrorResponse,
    CheckBatchRequest,
    CheckBatchResponse,
    HealthResponse,
)
from app.services import validator
from app.services.preprocessor import BatchLimitError

router = APIRouter(tags=["checker-v1"])


def _error_response(
    *,
    http_status: int,
    code: str,
    message: str,
    detail: str | None = None,
) -> JSONResponse:
    payload = ApiErrorResponse(
        code=code,
        message=message,
        status=http_status,
        detail=detail,
    )
    return JSONResponse(
        status_code=http_status,
        content=payload.model_dump(by_alias=True),
    )


@router.get("/health", response_model=HealthResponse, status_code=status.HTTP_200_OK)
async def health_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Return service health metadata."""
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.environment,
    )


@router.post(
    "/check",
    response_model=CheckBatchResponse,
    status_code=status.HTTP_200_OK,
    responses={
        status.HTTP_400_BAD_REQUEST: {"model": ApiErrorResponse},
    },
)
async def check_identifiers(
    payload: CheckBatchRequest,
) -> CheckBatchResponse | JSONResponse:
    """Run offline CIN/LLPIN preprocessing, format validation, and deduplication."""
    try:
        return validator.check_batch(
            payload.input_text,
            parse_mode=payload.parse_mode,
            strict_listing_mode=payload.strict_listing_mode,
        )
    except BatchLimitError as exc:
        return _error_response(
            http_status=status.HTTP_400_BAD_REQUEST,
            code="BATCH_LIMIT_EXCEEDED",
            message=str(exc),
            detail=str(exc),
        )
