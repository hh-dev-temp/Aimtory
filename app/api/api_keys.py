"""
API Key Management Endpoints
"""
from fastapi import APIRouter, HTTPException, Depends, Request
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta

from ..database.api_key_repository import api_key_repo
from ..models.api_keys import ApiKey, UsageRecord, UsageStats, KeyStatus, UsageType

router = APIRouter()

# Request/Response Models
class CreateAPIKeyRequest(BaseModel):
    key_name: str = Field(..., description="Name for the API key")
    description: Optional[str] = None
    
    # Usage limits
    monthly_extract_limit: int = Field(default=1000, ge=1, le=100000)
    monthly_summarize_limit: int = Field(default=1000, ge=1, le=100000)
    monthly_tag_limit: int = Field(default=1000, ge=1, le=100000)
    monthly_chat_limit: int = Field(default=5000, ge=1, le=500000)
    monthly_upload_limit: int = Field(default=500, ge=1, le=10000)
    
    # Security
    allowed_ips: Optional[List[str]] = None
    allowed_domains: Optional[List[str]] = None
    
    # Expiration
    expires_in_days: Optional[int] = Field(None, ge=1, le=365*2)  # Max 2 years

class CreateAPIKeyResponse(BaseModel):
    key_id: str
    api_key: str  # Plain text key (only returned once!)
    key_name: str
    description: Optional[str]
    status: KeyStatus
    created_at: datetime
    expires_at: Optional[datetime]
    
    # Usage limits
    monthly_extract_limit: int
    monthly_summarize_limit: int
    monthly_tag_limit: int
    monthly_chat_limit: int
    monthly_upload_limit: int
    
    message: str = "API key created successfully. Store this key securely - it won't be shown again."

class APIKeyListResponse(BaseModel):
    api_key_id: str
    key_name: str
    description: Optional[str]
    status: KeyStatus
    created_at: datetime
    last_used_at: Optional[datetime]
    expires_at: Optional[datetime]
    
    # Current usage
    current_extract_usage: int
    current_summarize_usage: int 
    current_tag_usage: int
    current_chat_usage: int
    current_upload_usage: int
    
    # Usage limits
    monthly_extract_limit: int
    monthly_summarize_limit: int
    monthly_tag_limit: int
    monthly_chat_limit: int
    monthly_upload_limit: int

class UpdateAPIKeyRequest(BaseModel):
    key_name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[KeyStatus] = None
    
    # Update limits
    monthly_extract_limit: Optional[int] = Field(None, ge=1, le=100000)
    monthly_summarize_limit: Optional[int] = Field(None, ge=1, le=100000)
    monthly_tag_limit: Optional[int] = Field(None, ge=1, le=100000)
    monthly_chat_limit: Optional[int] = Field(None, ge=1, le=500000)
    monthly_upload_limit: Optional[int] = Field(None, ge=1, le=10000)

class UsageStatsResponse(BaseModel):
    api_key_id: str
    key_name: str
    period_type: str
    period_start: datetime
    period_end: datetime
    
    # Usage counts
    total_requests: int
    extract_requests: int
    summarize_requests: int
    tag_requests: int
    chat_requests: int
    upload_requests: int
    
    # Performance
    successful_requests: int
    failed_requests: int
    error_rate: float
    avg_processing_time: float
    total_data_processed: int
    
    # Quota info
    total_monthly_limit: int
    total_monthly_used: int
    remaining_quota: int

# Helper function to get current user (simplified for now)
def get_current_user() -> str:
    return "default_user"

# API Key Management Endpoints

@router.post("/", response_model=CreateAPIKeyResponse)
async def create_api_key(request: CreateAPIKeyRequest, user_id: str = Depends(get_current_user)):
    """Create a new API key"""
    try:
        # Prepare key data
        key_data = request.dict()
        key_data["user_id"] = user_id
        
        # Set expiration if specified
        if request.expires_in_days:
            key_data["expires_at"] = datetime.utcnow() + timedelta(days=request.expires_in_days)
        
        # Remove expires_in_days from key_data as it's not part of the model
        key_data.pop("expires_in_days", None)
        
        # Create the API key
        api_key = api_key_repo.create_api_key(key_data)
        
        return CreateAPIKeyResponse(
            key_id=api_key.key_id,
            api_key=api_key.api_key,  # Return plain text key only once
            key_name=api_key.key_name,
            description=api_key.description,
            status=api_key.status,
            created_at=api_key.created_at,
            expires_at=api_key.expires_at,
            monthly_extract_limit=api_key.monthly_extract_limit,
            monthly_summarize_limit=api_key.monthly_summarize_limit,
            monthly_tag_limit=api_key.monthly_tag_limit,
            monthly_chat_limit=api_key.monthly_chat_limit,
            monthly_upload_limit=api_key.monthly_upload_limit
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create API key: {str(e)}")

@router.get("/", response_model=List[APIKeyListResponse])
async def list_api_keys(user_id: str = Depends(get_current_user)):
    """List all API keys for the current user"""
    try:
        api_keys = api_key_repo.list_api_keys_by_user(user_id)
        
        response = []
        for key in api_keys:
            response.append(APIKeyListResponse(
                api_key_id=key.key_id,
                key_name=key.key_name,
                description=key.description,
                status=key.status,
                created_at=key.created_at,
                last_used_at=key.last_used_at,
                expires_at=key.expires_at,
                current_extract_usage=key.current_extract_usage,
                current_summarize_usage=key.current_summarize_usage,
                current_tag_usage=key.current_tag_usage,
                current_chat_usage=key.current_chat_usage,
                current_upload_usage=key.current_upload_usage,
                monthly_extract_limit=key.monthly_extract_limit,
                monthly_summarize_limit=key.monthly_summarize_limit,
                monthly_tag_limit=key.monthly_tag_limit,
                monthly_chat_limit=key.monthly_chat_limit,
                monthly_upload_limit=key.monthly_upload_limit
            ))
        
        return response
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list API keys: {str(e)}")

@router.get("/{key_id}", response_model=APIKeyListResponse)
async def get_api_key(key_id: str, user_id: str = Depends(get_current_user)):
    """Get specific API key details"""
    try:
        api_key = api_key_repo.get_api_key_by_id(key_id)
        if not api_key:
            raise HTTPException(status_code=404, detail="API key not found")
        
        # Check ownership
        if api_key.user_id != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        return APIKeyListResponse(
            api_key_id=api_key.key_id,
            key_name=api_key.key_name,
            description=api_key.description,
            status=api_key.status,
            created_at=api_key.created_at,
            last_used_at=api_key.last_used_at,
            expires_at=api_key.expires_at,
            current_extract_usage=api_key.current_extract_usage,
            current_summarize_usage=api_key.current_summarize_usage,
            current_tag_usage=api_key.current_tag_usage,
            current_chat_usage=api_key.current_chat_usage,
            current_upload_usage=api_key.current_upload_usage,
            monthly_extract_limit=api_key.monthly_extract_limit,
            monthly_summarize_limit=api_key.monthly_summarize_limit,
            monthly_tag_limit=api_key.monthly_tag_limit,
            monthly_chat_limit=api_key.monthly_chat_limit,
            monthly_upload_limit=api_key.monthly_upload_limit
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get API key: {str(e)}")

@router.put("/{key_id}", response_model=APIKeyListResponse)
async def update_api_key(key_id: str, request: UpdateAPIKeyRequest, user_id: str = Depends(get_current_user)):
    """Update API key settings"""
    try:
        # Check if key exists and user owns it
        api_key = api_key_repo.get_api_key_by_id(key_id)
        if not api_key:
            raise HTTPException(status_code=404, detail="API key not found")
        
        if api_key.user_id != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        # Update the key
        updates = {k: v for k, v in request.dict().items() if v is not None}
        updated_key = api_key_repo.update_api_key(key_id, updates)
        
        if not updated_key:
            raise HTTPException(status_code=500, detail="Failed to update API key")
        
        return APIKeyListResponse(
            api_key_id=updated_key.key_id,
            key_name=updated_key.key_name,
            description=updated_key.description,
            status=updated_key.status,
            created_at=updated_key.created_at,
            last_used_at=updated_key.last_used_at,
            expires_at=updated_key.expires_at,
            current_extract_usage=updated_key.current_extract_usage,
            current_summarize_usage=updated_key.current_summarize_usage,
            current_tag_usage=updated_key.current_tag_usage,
            current_chat_usage=updated_key.current_chat_usage,
            current_upload_usage=updated_key.current_upload_usage,
            monthly_extract_limit=updated_key.monthly_extract_limit,
            monthly_summarize_limit=updated_key.monthly_summarize_limit,
            monthly_tag_limit=updated_key.monthly_tag_limit,
            monthly_chat_limit=updated_key.monthly_chat_limit,
            monthly_upload_limit=updated_key.monthly_upload_limit
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update API key: {str(e)}")

@router.delete("/{key_id}")
async def delete_api_key(key_id: str, user_id: str = Depends(get_current_user)):
    """Delete (revoke) API key"""
    try:
        # Check if key exists and user owns it
        api_key = api_key_repo.get_api_key_by_id(key_id)
        if not api_key:
            raise HTTPException(status_code=404, detail="API key not found")
        
        if api_key.user_id != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        # Delete the key
        success = api_key_repo.delete_api_key(key_id)
        if not success:
            raise HTTPException(status_code=500, detail="Failed to delete API key")
        
        return {"message": "API key revoked successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete API key: {str(e)}")

@router.get("/{key_id}/usage", response_model=UsageStatsResponse)
async def get_usage_stats(key_id: str, period: str = "monthly", user_id: str = Depends(get_current_user)):
    """Get usage statistics for API key"""
    try:
        # Validate period
        if period not in ["daily", "weekly", "monthly", "total"]:
            raise HTTPException(status_code=400, detail="Invalid period. Use: daily, weekly, monthly, or total")
        
        # Check if key exists and user owns it
        api_key = api_key_repo.get_api_key_by_id(key_id)
        if not api_key:
            raise HTTPException(status_code=404, detail="API key not found")
        
        if api_key.user_id != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        # Get usage statistics
        stats = api_key_repo.get_usage_stats(key_id, period)
        
        return UsageStatsResponse(
            api_key_id=stats.api_key_id,
            key_name=api_key.key_name,
            period_type=stats.period_type,
            period_start=stats.period_start,
            period_end=stats.period_end,
            total_requests=stats.total_requests,
            extract_requests=stats.extract_requests,
            summarize_requests=stats.summarize_requests,
            tag_requests=stats.tag_requests,
            chat_requests=stats.chat_requests,
            upload_requests=stats.upload_requests,
            successful_requests=stats.successful_requests,
            failed_requests=stats.failed_requests,
            error_rate=stats.error_rate,
            avg_processing_time=stats.avg_processing_time,
            total_data_processed=stats.total_data_processed,
            total_monthly_limit=stats.total_monthly_limit,
            total_monthly_used=stats.total_monthly_used,
            remaining_quota=stats.remaining_quota
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get usage stats: {str(e)}")

@router.post("/{key_id}/reset-usage")
async def reset_monthly_usage(key_id: str, user_id: str = Depends(get_current_user)):
    """Reset monthly usage counters (admin function)"""
    try:
        # Check if key exists and user owns it
        api_key = api_key_repo.get_api_key_by_id(key_id)
        if not api_key:
            raise HTTPException(status_code=404, detail="API key not found")
        
        if api_key.user_id != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        # Reset usage
        success = api_key_repo.reset_monthly_usage(key_id)
        if not success:
            raise HTTPException(status_code=500, detail="Failed to reset usage")
        
        return {"message": "Monthly usage reset successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to reset usage: {str(e)}")

# Public endpoint for API key validation (used by middleware)
@router.get("/validate/{api_key}")
async def validate_api_key(api_key: str, request: Request):
    """Validate API key (internal use)"""
    try:
        key_obj = api_key_repo.get_api_key_by_key(api_key)
        if not key_obj:
            raise HTTPException(status_code=401, detail="Invalid API key")
        
        if not key_obj.is_valid():
            raise HTTPException(status_code=401, detail="API key is expired or inactive")
        
        # Check IP restrictions if configured
        if key_obj.allowed_ips:
            client_ip = request.client.host if request.client else None
            if client_ip not in key_obj.allowed_ips:
                raise HTTPException(status_code=403, detail="IP address not allowed")
        
        return {
            "valid": True,
            "key_id": key_obj.key_id,
            "user_id": key_obj.user_id,
            "permissions": key_obj.permissions
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Validation failed: {str(e)}")