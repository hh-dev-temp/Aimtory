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
    
    def extract(
        self,
        *,
        storage: StorageRef,
        page_range: Optional[PageRange] = None,
        schema: Optional[List[str]] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> ExtractionResult:
        """Extract structured data from document"""
        ...
    
    def summarize(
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
    
    def tag(
        self,
        *,
        storage: StorageRef,
        taxonomy: Optional[List[str]] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> TaggingResult:
        """Generate document tags"""
        ...
    
    def chat(
        self,
        *,
        storage: StorageRef,
        question: str,
        context: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> ChatResult:
        """Answer specific questions about the document"""
        ...


def get_provider(provider_name: str) -> AIProvider:
    """Factory function to get AI provider instance"""
    from app.services.providers.local_stub import LocalProviderStub
    from app.services.providers.gemini import GeminiProvider
    
    if provider_name == "local":
        return LocalProviderStub()
    elif provider_name == "gemini":
        return GeminiProvider()
    else:
        raise ValueError(f"Unknown provider: {provider_name}")