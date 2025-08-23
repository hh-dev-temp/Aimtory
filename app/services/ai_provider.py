from typing import Protocol, List, Dict, Any, Optional
from pydantic import BaseModel
from datetime import datetime


class PageRange(BaseModel):
    start: Optional[int] = None
    end: Optional[int] = None


class StorageRef(BaseModel):
    storage_type: str  # "local" | "minio"
    path_or_key: str
    bucket: Optional[str] = None


class FieldItem(BaseModel):
    key: str
    value: Optional[str | float | bool] = None
    confidence: Optional[float] = None
    page: Optional[int] = None
    bbox: Optional[tuple[float, float, float, float]] = None


class ExtractionResult(BaseModel):
    file_id: str
    fields: List[Dict[str, Any]]  # Changed from List[FieldItem] to List[Dict[str, Any]]
    raw_json: Optional[Dict[str, Any]] = None
    provider: str
    model: Optional[str] = None
    elapsed_ms: int


class SummarizationResult(BaseModel):
    file_id: str
    summary: str
    confidence: Optional[float] = None
    provider: str
    model: Optional[str] = None
    elapsed_ms: int


class TaggingResult(BaseModel):
    file_id: str
    tags: List[Dict[str, Any]]  # [{"label": str, "confidence": float}]
    provider: str
    model: Optional[str] = None
    elapsed_ms: int


class ChatResult(BaseModel):
    file_id: str
    answer: str
    confidence: Optional[float] = None
    provider: str
    model: Optional[str] = None
    elapsed_ms: int


class AIProvider(Protocol):
    """Protocol for AI providers that handle document processing"""
    
    async def extract(
        self,
        *,
        storage: StorageRef,
        page_range: Optional[PageRange] = None,
        schema: Optional[List[str]] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> ExtractionResult:
        """Extract structured data from document"""
        ...
    
    async def summarize(
        self,
        *,
        storage: StorageRef,
        length: str,  # "s" | "m" | "l"
        style: str,   # "formal" | "academic" | "youtube" | "custom"
        custom_style: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> SummarizationResult:
        """Generate document summary"""
        ...
    
    async def tag(
        self,
        *,
        storage: StorageRef,
        taxonomy: Optional[List[str]] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> TaggingResult:
        """Generate document tags"""
        ...
    
    async def chat(
        self,
        *,
        storage: StorageRef,
        question: str,
        context: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> ChatResult:
        """Answer specific questions about the document"""
        ...


# Singleton instances to avoid recreating thread pools
_provider_instances = {}

def initialize_providers():
    """Pre-initialize providers to avoid blocking on first request"""
    global _provider_instances
    
    from app.services.providers.local_stub import LocalProviderStub
    from app.services.providers.gemini import GeminiProvider
    
    # Pre-create providers to warm them up
    try:
        _provider_instances["local"] = LocalProviderStub()
        print("[AI] Local provider initialized")
    except Exception as e:
        print(f"[AI] Warning: Could not initialize local provider: {e}")
    
    try:
        _provider_instances["gemini"] = GeminiProvider()
        print("[AI] Gemini provider initialized")
    except Exception as e:
        print(f"[AI] Warning: Could not initialize Gemini provider: {e}")

def get_provider(provider_name: str) -> AIProvider:
    """Factory function to get AI provider instance (singleton)"""
    global _provider_instances
    
    if provider_name not in _provider_instances:
        from app.services.providers.local_stub import LocalProviderStub
        from app.services.providers.gemini import GeminiProvider
        
        if provider_name == "local":
            _provider_instances[provider_name] = LocalProviderStub()
        elif provider_name == "gemini":
            _provider_instances[provider_name] = GeminiProvider()
        else:
            raise ValueError(f"Unknown provider: {provider_name}")
    
    return _provider_instances[provider_name]