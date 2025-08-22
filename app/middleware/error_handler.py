"""
Centralized error handling middleware for FastAPI
"""
from fastapi import Request, HTTPException
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
import logging
import traceback
from datetime import datetime
from typing import Union
import uuid

from ..utils.exceptions import BaseAPIException

logger = logging.getLogger(__name__)

async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """
    Global exception handler that provides consistent error responses
    """
    request_id = str(uuid.uuid4())
    timestamp = datetime.utcnow().isoformat()
    
    # Log the error with request context
    logger.error(
        f"Request {request_id} failed: {str(exc)}",
        extra={
            "request_id": request_id,
            "method": request.method,
            "url": str(request.url),
            "headers": dict(request.headers),
            "exception_type": type(exc).__name__
        },
        exc_info=True
    )
    
    # Handle different exception types
    if isinstance(exc, BaseAPIException):
        # Our custom structured exceptions
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": exc.detail,
                "request_id": request_id,
                "timestamp": timestamp
            }
        )
    
    elif isinstance(exc, RequestValidationError):
        # Pydantic validation errors
        errors = []
        for error in exc.errors():
            field = ".".join(str(x) for x in error["loc"])
            errors.append({
                "field": field,
                "message": error["msg"],
                "value": error.get("input", "")
            })
        
        return JSONResponse(
            status_code=422,
            content={
                "error": {
                    "error_code": "VALIDATION_ERROR",
                    "message": "Request validation failed",
                    "user_message": "입력값이 올바르지 않습니다",
                    "details": {"validation_errors": errors}
                },
                "request_id": request_id,
                "timestamp": timestamp
            }
        )
    
    elif isinstance(exc, (HTTPException, StarletteHTTPException)):
        # Standard HTTP exceptions
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": {
                    "error_code": "HTTP_ERROR",
                    "message": exc.detail,
                    "user_message": "요청 처리 중 오류가 발생했습니다"
                },
                "request_id": request_id,
                "timestamp": timestamp
            }
        )
    
    else:
        # Unexpected errors
        logger.critical(
            f"Unhandled exception in request {request_id}: {str(exc)}",
            extra={"request_id": request_id, "traceback": traceback.format_exc()}
        )
        
        return JSONResponse(
            status_code=500,
            content={
                "error": {
                    "error_code": "INTERNAL_SERVER_ERROR",
                    "message": "An unexpected error occurred",
                    "user_message": "서버에서 예기치 않은 오류가 발생했습니다",
                    "details": {"request_id": request_id}
                },
                "request_id": request_id,
                "timestamp": timestamp
            }
        )

async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    """Handle HTTP exceptions with consistent format"""
    return await global_exception_handler(request, exc)

async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    """Handle validation exceptions with consistent format"""
    return await global_exception_handler(request, exc)

def setup_error_handlers(app):
    """Setup all error handlers for the FastAPI app"""
    app.add_exception_handler(Exception, global_exception_handler)
    app.add_exception_handler(HTTPException, http_exception_handler)
    app.add_exception_handler(RequestValidationError, validation_exception_handler)
    app.add_exception_handler(StarletteHTTPException, http_exception_handler)