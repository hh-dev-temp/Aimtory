from pydantic import BaseModel, Field
from typing import Dict, Any, Optional, List
from datetime import datetime
from enum import Enum
import uuid

class KeyStatus(str, Enum):
    ACTIVE = "active"
    SUSPENDED = "suspended"  
    EXPIRED = "expired"
    REVOKED = "revoked"

class UsageType(str, Enum):
    EXTRACT = "extract"
    SUMMARIZE = "summarize"
    TAG = "tag" 
    CHAT = "chat"
    UPLOAD = "upload"

# Enhanced API key model with comprehensive usage tracking
class ApiKey(BaseModel):
    key_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    api_key: str  # This will be hashed in storage
    key_name: str
    description: Optional[str] = None
    user_id: str = "default_user"  # Simple user system for now
    
    # Status and permissions
    status: KeyStatus = KeyStatus.ACTIVE
    permissions: Dict[str, bool] = Field(default_factory=lambda: {
        "extract": True,
        "summarize": True, 
        "tag": True,
        "chat": True,
        "upload": True,
        "export": True
    })
    
    # Usage limits (per month)  
    monthly_extract_limit: int = 1000
    monthly_summarize_limit: int = 1000
    monthly_tag_limit: int = 1000
    monthly_chat_limit: int = 5000
    monthly_upload_limit: int = 500
    
    # Current usage counts (reset monthly)
    current_extract_usage: int = 0
    current_summarize_usage: int = 0
    current_tag_usage: int = 0
    current_chat_usage: int = 0
    current_upload_usage: int = 0
    
    # Security
    allowed_ips: Optional[List[str]] = None
    allowed_domains: Optional[List[str]] = None
    
    # Timestamps
    created_at: datetime = Field(default_factory=datetime.utcnow)
    expires_at: Optional[datetime] = None
    last_used_at: Optional[datetime] = None
    last_reset_at: datetime = Field(default_factory=datetime.utcnow)  # For monthly reset
    
    def is_valid(self) -> bool:
        """Check if API key is valid and active"""
        if self.status != KeyStatus.ACTIVE:
            return False
            
        if self.expires_at and self.expires_at < datetime.utcnow():
            return False
            
        return True
    
    def check_usage_limit(self, usage_type: UsageType) -> bool:
        """Check if usage is within limits"""
        if usage_type == UsageType.EXTRACT:
            return self.current_extract_usage < self.monthly_extract_limit
        elif usage_type == UsageType.SUMMARIZE:
            return self.current_summarize_usage < self.monthly_summarize_limit
        elif usage_type == UsageType.TAG:
            return self.current_tag_usage < self.monthly_tag_limit
        elif usage_type == UsageType.CHAT:
            return self.current_chat_usage < self.monthly_chat_limit
        elif usage_type == UsageType.UPLOAD:
            return self.current_upload_usage < self.monthly_upload_limit
        return False
    
    def increment_usage(self, usage_type: UsageType) -> None:
        """Increment usage counter and update last used timestamp"""
        if usage_type == UsageType.EXTRACT:
            self.current_extract_usage += 1
        elif usage_type == UsageType.SUMMARIZE:
            self.current_summarize_usage += 1
        elif usage_type == UsageType.TAG:
            self.current_tag_usage += 1
        elif usage_type == UsageType.CHAT:
            self.current_chat_usage += 1
        elif usage_type == UsageType.UPLOAD:
            self.current_upload_usage += 1
        
        self.last_used_at = datetime.utcnow()
    
    def check_permission(self, operation: str) -> bool:
        """Check if key has permission for operation"""
        return self.permissions.get(operation, False)

# Usage record for detailed tracking
class UsageRecord(BaseModel):
    record_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    api_key_id: str
    user_id: str
    usage_type: UsageType
    
    # Request details
    endpoint: str
    method: str = "POST"  # HTTP method
    request_size: int = 0  # bytes
    response_size: int = 0  # bytes
    processing_time: float = 0.0  # seconds
    
    # Status
    success: bool = True
    status_code: int = 200
    error_message: Optional[str] = None
    
    # Metadata  
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    client_ip: Optional[str] = None
    user_agent: Optional[str] = None
    
    # AI processing details
    provider: Optional[str] = None  # "gemini", "local"
    model_used: Optional[str] = None
    tokens_used: Optional[int] = None
    confidence_score: Optional[float] = None
    
    # Document context
    document_id: Optional[str] = None
    file_type: Optional[str] = None
    file_size: Optional[int] = None

# Usage statistics summary
class UsageStats(BaseModel):
    api_key_id: str
    period_type: str  # "daily", "weekly", "monthly", "total"
    period_start: datetime
    period_end: datetime
    
    # Request counts
    total_requests: int = 0
    extract_requests: int = 0
    summarize_requests: int = 0
    tag_requests: int = 0
    chat_requests: int = 0
    upload_requests: int = 0
    
    # Success/failure
    successful_requests: int = 0
    failed_requests: int = 0
    error_rate: float = 0.0
    
    # Performance metrics
    avg_processing_time: float = 0.0
    total_processing_time: float = 0.0
    total_data_processed: int = 0  # bytes
    
    # Limits and remaining
    total_monthly_limit: int = 0
    total_monthly_used: int = 0
    remaining_quota: int = 0