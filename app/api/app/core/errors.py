from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import ValidationError


class HttpError(Exception):
    def __init__(self, status: int, message: str, details: dict | None = None):
        self.status = status
        self.message = message
        self.details = details
        super().__init__(message)


async def http_error_handler(_request: Request, exc: HttpError) -> JSONResponse:
    body: dict = {"error": exc.message}
    if exc.details:
        body["details"] = exc.details
    return JSONResponse(status_code=exc.status, content=body)


async def validation_error_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
    fields: dict[str, str] = {}
    for err in exc.errors():
        loc = err.get("loc") or ()
        # skip "body"
        parts = [str(p) for p in loc if p != "body"]
        key = ".".join(parts) or "_"
        fields.setdefault(key, err.get("msg", "Invalid value"))
    return JSONResponse(status_code=400, content={"error": "Validation failed", "details": fields})


async def unhandled_error_handler(_request: Request, exc: Exception) -> JSONResponse:
    print("[error]", exc)
    return JSONResponse(status_code=500, content={"error": "Internal server error"})
