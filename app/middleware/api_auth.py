"""
API Authentication Middleware
Handles API key validation and usage tracking for all requests
"""
import time
from fastapi import Request, HTTPException, Response
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.base import BaseHTTPMiddleware
from typing import Optional

from ..database.api_key_repository import api_key_repo
from ..models.api_keys import UsageRecord, UsageType

class APIKeyMiddleware(BaseHTTPMiddleware):
    """Middleware for API key authentication and usage tracking"""
    
    def __init__(self, app, require_auth: bool = True):
        super().__init__(app)
        self.require_auth = require_auth
        self.protected_paths = [
            "/api/ai/",
            "/api/chat/",
            "/api/documents/upload",
            "/api/schemas/"
        ]
        self.public_paths = [
            "/healthz",
            "/api/api-keys/validate/",
            "/docs",
            "/openapi.json",
            "/redoc"
        ]
    
    def is_protected_path(self, path: str) -> bool:
        """Check if path requires API key authentication"""
        # Check public paths first
        for public_path in self.public_paths:
            if path.startswith(public_path):
                return False
        
        # Check protected paths
        for protected_path in self.protected_paths:
            if path.startswith(protected_path):
                return True
        
        return False
    
    def get_usage_type(self, path: str, method: str) -> Optional[UsageType]:
        """Determine usage type from request path"""
        if "/ai/extract" in path:
            return UsageType.EXTRACT
        elif "/ai/summarize" in path:
            return UsageType.SUMMARIZE
        elif "/ai/tag" in path:
            return UsageType.TAG
        elif "/chat/" in path:
            return UsageType.CHAT
        elif "/documents/upload" in path:
            return UsageType.UPLOAD
        return None
    
    async def dispatch(self, request: Request, call_next):
        """Process request with API key validation and usage tracking"""
        start_time = time.time()
        path = request.url.path
        method = request.method
        
        # Skip authentication for non-protected paths
        if not self.is_protected_path(path):
            response = await call_next(request)
            return response
        
        # Extract API key from header
        api_key = None
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            api_key = auth_header[7:]  # Remove "Bearer " prefix
        
        # Alternative: check for API key in X-API-Key header
        if not api_key:
            api_key = request.headers.get("X-API-Key")
        
        # Alternative: check for API key in query parameters (less secure)
        if not api_key:
            api_key = request.query_params.get("api_key")
        
        if not api_key:
            return Response(
                content='{"error": "API key required. Provide it in Authorization header as Bearer token, X-API-Key header, or api_key query parameter."}',
                status_code=401,
                media_type="application/json"
            )
        
        # Validate API key
        try:
            key_obj = api_key_repo.get_api_key_by_key(api_key)
            if not key_obj:
                return Response(
                    content='{"error": "Invalid API key"}',
                    status_code=401,
                    media_type="application/json"
                )
            
            if not key_obj.is_valid():
                return Response(
                    content='{"error": "API key is expired or inactive"}',
                    status_code=401,
                    media_type="application/json"
                )
            
            # Check IP restrictions
            if key_obj.allowed_ips:
                client_ip = request.client.host if request.client else None
                if client_ip and client_ip not in key_obj.allowed_ips:
                    return Response(
                        content='{"error": "IP address not allowed"}',
                        status_code=403,
                        media_type="application/json"
                    )
            
            # Check usage limits
            usage_type = self.get_usage_type(path, method)
            if usage_type and not key_obj.check_usage_limit(usage_type):
                return Response(
                    content=f'{{"error": "Usage limit exceeded for {usage_type.value} operations"}}',
                    status_code=429,
                    media_type="application/json"
                )
            
            # Check permissions
            if usage_type:
                operation = usage_type.value
                if not key_obj.check_permission(operation):
                    return Response(
                        content=f'{{"error": "Permission denied for {operation} operation"}}',
                        status_code=403,
                        media_type="application/json"
                    )
            
            # Add user context to request
            request.state.api_key = key_obj
            request.state.user_id = key_obj.user_id
            request.state.usage_type = usage_type
            
        except Exception as e:
            return Response(
                content=f'{{"error": "Authentication failed: {str(e)}"}}',
                status_code=500,
                media_type="application/json"
            )
        
        # Process the request
        try:
            response = await call_next(request)
            success = response.status_code < 400
            error_message = None
            
        except Exception as e:
            success = False
            error_message = str(e)
            response = Response(
                content=f'{{"error": "Request processing failed: {str(e)}"}}',
                status_code=500,
                media_type="application/json"
            )
        
        # Record usage
        try:
            processing_time = time.time() - start_time
            
            if usage_type:
                # Get request/response sizes
                request_size = 0
                if hasattr(request, 'body'):
                    try:
                        body = await request.body() if hasattr(request, 'body') else b""
                        request_size = len(body)
                    except:
                        pass
                
                response_size = 0
                if hasattr(response, 'body'):
                    try:
                        response_size = len(response.body)
                    except:
                        pass
                
                # Create usage record
                usage_record = UsageRecord(
                    api_key_id=key_obj.key_id,
                    user_id=key_obj.user_id,
                    usage_type=usage_type,
                    endpoint=path,
                    method=method,
                    request_size=request_size,
                    response_size=response_size,
                    processing_time=processing_time,
                    success=success,
                    status_code=response.status_code,
                    error_message=error_message,
                    client_ip=request.client.host if request.client else None,
                    user_agent=request.headers.get("User-Agent")
                )
                
                # Record usage and increment counters
                api_key_repo.record_usage(usage_record)
                
                # Update the API key object
                if success:
                    key_obj.increment_usage(usage_type)
                    api_key_repo.update_api_key(key_obj.key_id, {
                        f"current_{usage_type.value}_usage": getattr(key_obj, f"current_{usage_type.value}_usage"),
                        "last_used_at": key_obj.last_used_at
                    })
        
        except Exception as e:
            # Log error but don't fail the request
            print(f"Failed to record usage: {str(e)}")
        
        return response

class OptionalAPIKeyMiddleware(APIKeyMiddleware):
    """Middleware that tracks usage but doesn't require API keys (for development)"""
    
    def __init__(self, app):
        super().__init__(app, require_auth=False)
    
    async def dispatch(self, request: Request, call_next):
        """Process request with optional API key validation"""
        path = request.url.path
        
        # Skip for non-API paths
        if not self.is_protected_path(path):
            response = await call_next(request)
            return response
        
        # Try to get API key but don't require it
        api_key = None
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            api_key = auth_header[7:]
        
        if not api_key:
            api_key = request.headers.get("X-API-Key")
        
        if not api_key:
            api_key = request.query_params.get("api_key")
        
        # If API key provided, validate it
        if api_key:
            try:
                key_obj = api_key_repo.get_api_key_by_key(api_key)
                if key_obj and key_obj.is_valid():
                    request.state.api_key = key_obj
                    request.state.user_id = key_obj.user_id
                else:
                    # Invalid key, but continue without auth
                    request.state.api_key = None
                    request.state.user_id = "anonymous"
            except:
                request.state.api_key = None
                request.state.user_id = "anonymous"
        else:
            # No key provided, continue without auth
            request.state.api_key = None
            request.state.user_id = "anonymous"
        
        # Process request normally
        response = await call_next(request)
        return response

# Dependency for getting current user from API key
def get_current_user_from_api_key(request: Request) -> str:
    """Get user ID from validated API key"""
    return getattr(request.state, 'user_id', 'anonymous')

def get_current_api_key(request: Request):
    """Get validated API key object"""
    return getattr(request.state, 'api_key', None)