from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from datetime import datetime
from enum import Enum
import uuid

class MessageRole(str, Enum):
    USER = "USER"
    ASSISTANT = "ASSISTANT"

# Chat session model
class ChatSession(BaseModel):
    session_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    document_id: str
    title: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    last_message_at: datetime = Field(default_factory=datetime.utcnow)
    message_count: int = 0
    is_active: bool = True

# Chat message model
class ChatMessage(BaseModel):
    message_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    session_id: str
    document_id: str
    role: MessageRole
    content: str
    context_used: Optional[Dict[str, Any]] = None  # Document sections used for response
    provider: Optional[str] = None
    model: Optional[str] = None
    confidence: Optional[float] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    processing_time: Optional[int] = None  # milliseconds
    
    class Config:
        use_enum_values = True