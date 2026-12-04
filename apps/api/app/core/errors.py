import logging
from typing import Any

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.middleware import request_id_ctx

logger = logging.getLogger(__name__)

HTTP_ERROR_CODES: dict[int, str] = {
    400: "invalid_request",
    401: "unauthenticated",
    403: "forbidden",
    404: "not_found",
    405: "method_not_allowed",
    409: "conflict",
    415: "unsupported_media_type",
    422: "validation_error",
    429: "too_many_requests",
}

HTTP_ERROR_MESSAGES: dict[int, str] = {
    400: "Solicitação inválida.",
    401: "Autenticação necessária.",
    403: "Acesso negado.",
    404: "Recurso não encontrado.",
    405: "Método não permitido.",
    409: "Conflito com o estado atual do recurso.",
    415: "Formato de conteúdo não suportado.",
    422: "Dados inválidos.",
    429: "Muitas solicitações. Tente novamente em instantes.",
}

VALIDATION_MESSAGES: dict[str, str] = {
    "missing": "Campo obrigatório.",
    "literal_error": "Valor inválido.",
    "string_pattern_mismatch": "Formato inválido.",
    "string_too_short": "Valor muito curto.",
    "string_too_long": "Valor muito longo.",
    "too_short": "Valor muito curto.",
    "too_long": "Valor muito longo.",
    "value_error": "Valor inválido.",
}


class ApiError(Exception):
    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        details: Any | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details


def _error_response(
    status_code: int,
    code: str,
    message: str,
    details: Any | None = None,
) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "error": {
                "code": code,
                "message": message,
                "details": details,
                "request_id": request_id_ctx.get(),
            }
        },
    )


async def api_error_handler(request: Request, exc: Exception) -> JSONResponse:
    error = exc if isinstance(exc, ApiError) else ApiError(500, "internal_error", "Erro interno.")
    return _error_response(error.status_code, error.code, error.message, error.details)


async def validation_error_handler(request: Request, exc: Exception) -> JSONResponse:
    if not isinstance(exc, RequestValidationError):
        return await unhandled_exception_handler(request, exc)

    details = []
    for item in exc.errors():
        location = item.get("loc", ())
        field = ".".join(str(part) for part in location if part not in ("body", "query", "path"))
        error_type = str(item.get("type", ""))
        details.append(
            {
                "field": field or "body",
                "message": VALIDATION_MESSAGES.get(error_type, "Valor inválido."),
            }
        )
    return _error_response(422, "validation_error", "Dados inválidos.", details)


async def http_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    if not isinstance(exc, StarletteHTTPException):
        return await unhandled_exception_handler(request, exc)

    code = HTTP_ERROR_CODES.get(exc.status_code, "http_error")
    message = HTTP_ERROR_MESSAGES.get(exc.status_code, "Não foi possível concluir a solicitação.")
    return _error_response(exc.status_code, code, message)


async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("unhandled error")
    return _error_response(500, "internal_error", "Erro interno.")
