import time
import asyncio
from typing import List, Dict, Any, Optional
from datetime import datetime

from app.services.ai_provider import (
    AIProvider, 
    StorageRef, 
    PageRange, 
    ExtractionResult, 
    SummarizationResult, 
    TaggingResult,
    ChatResult,
    FieldItem
)


class LocalProviderStub:
    """Stub implementation for local AI provider - returns mock data for testing"""
    
    def __init__(self, base_url: Optional[str] = None):
        self.base_url = base_url or "http://localhost:8001"
    
    async def extract(
        self,
        *,
        storage: StorageRef,
        page_range: Optional[PageRange] = None,
        schema: Optional[List[str]] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> ExtractionResult:
        """Mock extraction following client workflow specifications"""
        start_time = time.time()
        
        # Simulate processing delay (async)
        await asyncio.sleep(0.1)
        
        # Determine user type from metadata
        is_new_user = metadata.get("is_new_user", True) if metadata else True
        
        # Comprehensive field set for new users
        all_mock_fields = [
            FieldItem(key="invoice_number", value="INV-2025-0820", confidence=0.97, page=1),
            FieldItem(key="total_amount", value=125000.0, confidence=0.93, page=1),
            FieldItem(key="issue_date", value="2025-08-20", confidence=0.89, page=1),
            FieldItem(key="due_date", value="2025-09-20", confidence=0.86, page=1),
            FieldItem(key="company_name", value="ACME 주식회사", confidence=0.91, page=1),
            FieldItem(key="client_name", value="홍길동", confidence=0.88, page=1),
            FieldItem(key="client_address", value="서울시 강남구", confidence=0.84, page=1),
            FieldItem(key="client_phone", value="010-1234-5678", confidence=0.82, page=1),
            FieldItem(key="tax_amount", value=12500.0, confidence=0.79, page=1),
            FieldItem(key="service_description", value="웹 애플리케이션 개발", confidence=0.87, page=1),
            FieldItem(key="payment_terms", value="계약 후 30일 이내", confidence=0.76, page=1),
            FieldItem(key="project_manager", value="김철수", confidence=0.83, page=1)
        ]
        
        # Logic based on user type and schema
        if schema and not is_new_user:
            # Existing user: Return only requested fields (include null if not found)
            mock_fields = []
            for field_name in schema:
                found_field = next((f for f in all_mock_fields if f.key == field_name), None)
                if found_field:
                    mock_fields.append(found_field)
                else:
                    # Include requested field with null value if not found
                    mock_fields.append(FieldItem(key=field_name, value=None, confidence=0.0, page=1))
        elif is_new_user:
            # New user: Return all possible fields for selection
            mock_fields = all_mock_fields
        else:
            # Fallback: basic fields
            mock_fields = all_mock_fields[:3]
        
        elapsed_ms = int((time.time() - start_time) * 1000)
        
        return ExtractionResult(
            file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
            fields=mock_fields,
            raw_json={
                "provider_response": "mock_data",
                "processed_pages": page_range.dict() if page_range else {"start": 1, "end": 1}
            },
            provider="local_stub",
            model="mock_model_v1",
            elapsed_ms=elapsed_ms
        )
    
    async def summarize(
        self,
        *,
        storage: StorageRef,
        length: str,
        style: str,
        custom_style: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> SummarizationResult:
        """Mock summarization"""
        start_time = time.time()
        time.sleep(0.05)
        
        # Mock summaries based on client specifications (S/M/L lengths)
        base_summaries = {
            "s": "견적서 문서입니다.",
            "m": "이 문서는 ACME사에서 발행한 견적서로, 총 금액 125,000원의 소프트웨어 개발 서비스에 대한 내용을 담고 있습니다.",
            "l": "본 견적서는 ACME 주식회사에서 2025년 8월 20일 발행한 소프트웨어 개발 서비스 견적서입니다. 견적 번호는 INV-2025-0820이며, 총 견적 금액은 125,000원입니다. 주요 서비스 항목으로는 웹 애플리케이션 개발, API 설계 및 구현 등이 포함되어 있습니다. 결제 조건은 계약 후 30일 이내이며, 프로젝트 매니저는 김철수입니다."
        }
        
        base_summary = base_summaries.get(length, base_summaries["m"])
        
        # Apply style transformations matching client specs
        if style == "formal":
            summary = f"【정식 문서】 {base_summary}"
        elif style == "academic":
            summary = f"문서 분석 결과, {base_summary} 이는 표준적인 상업 견적서의 형태를 띠고 있습니다."
        elif style == "youtube":
            summary = f"📄 {base_summary} 깔끔하게 정리된 견적서네요! 👍✨"
        elif style == "custom" and custom_style:
            summary = f"[{custom_style}] {base_summary}"
        else:
            summary = base_summary
        
        elapsed_ms = int((time.time() - start_time) * 1000)
        
        return SummarizationResult(
            file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
            summary=summary,
            confidence=0.85,
            provider="local_stub",
            model="mock_summarizer_v1",
            elapsed_ms=elapsed_ms
        )
    
    async def tag(
        self,
        *,
        storage: StorageRef,
        taxonomy: Optional[List[str]] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> TaggingResult:
        """Mock tagging"""
        start_time = time.time()
        time.sleep(0.03)
        
        # Mock tags
        mock_tags = [
            {"label": "견적서", "confidence": 0.95},
            {"label": "ACME", "confidence": 0.88},
            {"label": "소프트웨어", "confidence": 0.82},
            {"label": "긴급", "confidence": 0.76}
        ]
        
        # Filter by taxonomy if provided
        if taxonomy:
            mock_tags = [tag for tag in mock_tags if tag["label"] in taxonomy]
        
        elapsed_ms = int((time.time() - start_time) * 1000)
        
        return TaggingResult(
            file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
            tags=mock_tags,
            provider="local_stub",
            model="mock_tagger_v1",
            elapsed_ms=elapsed_ms
        )
    
    async def chat(
        self,
        *,
        storage: StorageRef,
        question: str,
        context: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> ChatResult:
        """Mock chat responses for testing"""
        start_time = time.time()
        time.sleep(0.02)  # Quick mock response
        
        # Pattern-based mock responses
        question_lower = question.lower()
        
        if any(word in question_lower for word in ["금액", "amount", "가격", "price", "총액", "total"]):
            answer = "총 금액은 125,000원입니다."
        elif any(word in question_lower for word in ["회사", "company", "업체", "기업"]):
            answer = "발행업체는 ACME 주식회사입니다."
        elif any(word in question_lower for word in ["날짜", "date", "언제", "when"]):
            answer = "발행일은 2025년 8월 20일입니다."
        elif any(word in question_lower for word in ["서비스", "service", "내용", "content"]):
            answer = "웹 애플리케이션 개발 서비스입니다."
        elif any(word in question_lower for word in ["연락", "contact", "전화", "phone"]):
            answer = "연락처는 010-1234-5678입니다."
        else:
            answer = f"'{question}'에 대한 정보를 문서에서 찾고 있습니다."
        
        elapsed_ms = int((time.time() - start_time) * 1000)
        
        return ChatResult(
            file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
            answer=answer,
            confidence=0.80,
            provider="local_stub", 
            model="mock_chat_v1",
            elapsed_ms=elapsed_ms
        )