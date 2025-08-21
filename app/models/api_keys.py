from pydantic import BaseModel, Field
from typing import Dict, Any, Optional
from datetime import datetime
import uuid

# API key model
class ApiKey(BaseModel):
    key_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    api_key: str  # This will be hashed
    key_name: str
    document_id: Optional[str] = None  # Document-specific key
    permissions: Dict[str, bool] = Field(default_factory=lambda: {
        "read": True, 
        "write": False, 
        "export": True
    })
    usage_limit: Optional[int] = None  # requests per period
    usage_count: int = 0
    created_at: datetime = Field(default_factory=datetime.utcnow)
    expires_at: Optional[datetime] = None
    last_used_at: Optional[datetime] = None
    is_active: bool = True