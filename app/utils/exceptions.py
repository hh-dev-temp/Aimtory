"""
Custom exception classes for better error handling
"""
from fastapi import HTTPException
from typing import Optional, Dict, Any
import logging

logger = logging.getLogger(__name__)

class BaseAPIException(HTTPException):
    """Base exception for API errors with structured response"""
    
    def __init__(
        self,
        status_code: int,
        error_code: str,
        message: str,
        details: Optional[Dict[str, Any]] = None,
        user_message: Optional[str] = None
    ):
        self.error_code = error_code
        self.user_message = user_message or message
        self.details = details or {}
        
        detail = {
            "error_code": error_code,
            "message": message,
            "user_message": self.user_message,
            "details": self.details
        }
        
        super().__init__(status_code=status_code, detail=detail)
        
        # Log the error
        logger.error(f"API Error [{error_code}]: {message}", extra={"details": self.details})

class DocumentNotFoundError(BaseAPIException):
    """Document not found or inaccessible"""
    def __init__(self, file_id: str, details: Optional[Dict[str, Any]] = None):
        super().__init__(
            status_code=404,
            error_code="DOCUMENT_NOT_FOUND",
            message=f"Document with ID '{file_id}' not found or inaccessible",
            user_message="요청한 문서를 찾을 수 없습니다. 파일이 삭제되었거나 접근 권한이 없을 수 있습니다.",
            details={"file_id": file_id, **(details or {})}
        )

class AIProviderError(BaseAPIException):
    """AI provider related errors"""
    def __init__(self, provider: str, operation: str, original_error: str, details: Optional[Dict[str, Any]] = None):
        super().__init__(
            status_code=502,
            error_code="AI_PROVIDER_ERROR",
            message=f"AI provider '{provider}' failed during {operation}: {original_error}",
            user_message=f"AI 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
            details={"provider": provider, "operation": operation, "original_error": original_error, **(details or {})}
        )

class InvalidFileFormatError(BaseAPIException):
    """Invalid file format or corrupted file"""
    def __init__(self, filename: str, expected_formats: list, details: Optional[Dict[str, Any]] = None):
        super().__init__(
            status_code=400,
            error_code="INVALID_FILE_FORMAT",
            message=f"File '{filename}' has invalid format. Expected: {', '.join(expected_formats)}",
            user_message=f"지원하지 않는 파일 형식입니다. 지원 형식: {', '.join(expected_formats)}",
            details={"filename": filename, "expected_formats": expected_formats, **(details or {})}
        )

class FileTooLargeError(BaseAPIException):
    """File size exceeds limits"""
    def __init__(self, filename: str, file_size: int, max_size: int, details: Optional[Dict[str, Any]] = None):
        super().__init__(
            status_code=413,
            error_code="FILE_TOO_LARGE",
            message=f"File '{filename}' size {file_size} bytes exceeds limit of {max_size} bytes",
            user_message=f"파일 크기가 너무 큽니다. 최대 {max_size // (1024*1024)}MB까지 업로드 가능합니다.",
            details={"filename": filename, "file_size": file_size, "max_size": max_size, **(details or {})}
        )

class ProcessingTimeoutError(BaseAPIException):
    """Processing operation timed out"""
    def __init__(self, operation: str, timeout_seconds: int, details: Optional[Dict[str, Any]] = None):
        super().__init__(
            status_code=408,
            error_code="PROCESSING_TIMEOUT",
            message=f"Operation '{operation}' timed out after {timeout_seconds} seconds",
            user_message="처리 시간이 초과되었습니다. 문서가 너무 크거나 복잡할 수 있습니다.",
            details={"operation": operation, "timeout_seconds": timeout_seconds, **(details or {})}
        )

class RateLimitExceededError(BaseAPIException):
    """API rate limit exceeded"""
    def __init__(self, limit: int, window_seconds: int, details: Optional[Dict[str, Any]] = None):
        super().__init__(
            status_code=429,
            error_code="RATE_LIMIT_EXCEEDED",
            message=f"Rate limit exceeded: {limit} requests per {window_seconds} seconds",
            user_message="요청 한도를 초과했습니다. 잠시 후 다시 시도해주세요.",
            details={"limit": limit, "window_seconds": window_seconds, **(details or {})}
        )

class ValidationError(BaseAPIException):
    """Request validation failed"""
    def __init__(self, field: str, value: Any, reason: str, details: Optional[Dict[str, Any]] = None):
        super().__init__(
            status_code=422,
            error_code="VALIDATION_ERROR",
            message=f"Validation failed for field '{field}': {reason}",
            user_message=f"입력값이 올바르지 않습니다: {reason}",
            details={"field": field, "value": str(value), "reason": reason, **(details or {})}
        )

def handle_provider_exception(provider: str, operation: str, exception: Exception) -> AIProviderError:
    """Convert provider exceptions to structured API errors"""
    error_msg = str(exception)
    
    # Map specific provider errors to user-friendly messages
    if "rate limit" in error_msg.lower():
        return RateLimitExceededError(100, 3600, {"provider": provider})
    elif "timeout" in error_msg.lower():
        return ProcessingTimeoutError(operation, 300, {"provider": provider})
    elif "invalid api key" in error_msg.lower() or "unauthorized" in error_msg.lower():
        return AIProviderError(provider, operation, "Authentication failed")
    elif "file not found" in error_msg.lower():
        return DocumentNotFoundError("unknown", {"provider_error": error_msg})
    else:
        return AIProviderError(provider, operation, error_msg)