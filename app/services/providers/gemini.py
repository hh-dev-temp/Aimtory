import os
import time
import json
import asyncio
from concurrent.futures import ThreadPoolExecutor
from typing import List, Dict, Any, Optional
import google.generativeai as genai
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


class GeminiProvider:
    """Real Gemini AI provider implementation with async support"""
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        if not self.api_key:
            raise ValueError("GEMINI_API_KEY not found in environment")
        
        genai.configure(api_key=self.api_key)
        self.model = genai.GenerativeModel('gemini-2.5-flash-lite')
        # Thread pool for blocking operations - increase workers for better concurrency
        self._executor = ThreadPoolExecutor(max_workers=10)
        
        # Pre-initialize the file client to avoid blocking on first upload
        # This forces the client initialization to happen during provider creation
        # rather than during the first request
        try:
            from google.generativeai.client import get_default_file_client
            # Force client initialization by calling it once
            _ = get_default_file_client()
            print("[GEMINI] File client pre-initialized successfully")
        except Exception as e:
            print(f"[GEMINI] Warning: Could not pre-initialize file client: {e}")
    
    def _load_file_from_storage(self, storage: StorageRef) -> bytes:
        """Load file from storage (local or MinIO)"""
        if storage.storage_type == "local":
            with open(storage.path_or_key, "rb") as f:
                return f.read()
        else:
            # TODO: Implement MinIO file loading
            raise NotImplementedError("MinIO loading not yet implemented")
    
    async def extract(
        self,
        *,
        storage: StorageRef,
        page_range: Optional[PageRange] = None,
        schema: Optional[List[str]] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> ExtractionResult:
        """Extract structured data from document using Gemini (async)"""
        start_time = time.time()
        
        try:
            # Run blocking Gemini operations in thread pool
            loop = asyncio.get_event_loop()
            
            # Upload file in thread pool to avoid blocking
            uploaded_file = await loop.run_in_executor(
                self._executor,
                genai.upload_file,
                storage.path_or_key
            )
            
            # Simple extraction prompt
            prompt = """
            Analyze this PDF document and extract ALL information you can find.
            
            Return the result as a JSON object with this structure:
            {
                "extracted_fields": [
                    {"key": "field_name", "value": "actual_value", "confidence": 0.95, "page": 1}
                ]
            }
            
            Extract everything: dates, numbers, names, addresses, amounts, company names, etc.
            Be thorough and extract real values from the document.
            """
            
            # Generate response in thread pool to avoid blocking
            response = await loop.run_in_executor(
                self._executor,
                self.model.generate_content,
                [uploaded_file, prompt]
            )
            
            # Parse response
            try:
                response_text = response.text.strip()
                if response_text.startswith("```json"):
                    response_text = response_text[7:-3]
                elif response_text.startswith("```"):
                    response_text = response_text[3:-3]
                
                parsed_response = json.loads(response_text)
                extracted_fields = parsed_response.get("extracted_fields", [])
                
                # Keep as plain dictionaries (no FieldItem conversion)
                fields = []
                for field_data in extracted_fields:
                    field_dict = {
                        "key": field_data.get("key", ""),
                        "value": field_data.get("value"),
                        "confidence": field_data.get("confidence", 0.8),
                        "page": field_data.get("page", 1)
                    }
                    fields.append(field_dict)
                
                # If no fields extracted, show raw response for debugging
                if not fields:
                    fields = [
                        {
                            "key": "debug_response",
                            "value": response.text[:500],
                            "confidence": 0.1,
                            "page": 1
                        }
                    ]
                
            except json.JSONDecodeError as e:
                # Fallback: show raw response
                fields = [
                    {
                        "key": "raw_response",
                        "value": response.text[:500],
                        "confidence": 0.1,
                        "page": 1
                    }
                ]
                parsed_response = {"error": f"JSON parse error: {str(e)}", "raw_response": response.text}
            
            # Clean up uploaded file (async)
            try:
                await loop.run_in_executor(
                    self._executor,
                    genai.delete_file,
                    uploaded_file.name
                )
            except:
                pass
            
            elapsed_ms = int((time.time() - start_time) * 1000)
            
            return ExtractionResult(
                file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                fields=fields,  # Already plain dictionaries
                raw_json=parsed_response,
                provider="gemini",
                model="gemini-2.5-flash-lite",
                elapsed_ms=elapsed_ms
            )
            
        except Exception as e:
            elapsed_ms = int((time.time() - start_time) * 1000)
            error_field = {
                "key": "error",
                "value": str(e),
                "confidence": 0.0,
                "page": 1
            }
            return ExtractionResult(
                file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                fields=[error_field],  # Already a dict
                raw_json={"error": str(e)},
                provider="gemini",
                model="gemini-2.5-flash-lite",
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
        """Generate document summary using Gemini (async)"""
        start_time = time.time()
        
        try:
            # Run blocking operations in thread pool
            loop = asyncio.get_event_loop()
            
            print(f"[GEMINI DEBUG] Summarize - Uploading file: {storage.path_or_key}")
            # Check if file exists and get basic info
            import os
            if os.path.exists(storage.path_or_key):
                file_size = os.path.getsize(storage.path_or_key)
                print(f"[GEMINI DEBUG] File exists, size: {file_size} bytes")
            else:
                print(f"[GEMINI DEBUG] File does not exist!")
                
            # Upload file in thread pool to avoid blocking
            uploaded_file = await loop.run_in_executor(
                self._executor,
                genai.upload_file,
                storage.path_or_key
            )
            print(f"[GEMINI DEBUG] Summarize - File uploaded successfully: {uploaded_file.name}")
            print(f"[GEMINI DEBUG] Summarize - Custom style: {custom_style[:100] if custom_style else None}")
            
            # Create summary prompt based on length and style matching client specs
            length_instructions = {
                "s": "1-2 sentences, very concise and brief",
                "m": "1 paragraph, 3-5 sentences, medium length", 
                "l": "2-3 paragraphs, detailed and comprehensive summary"
            }
            
            style_instructions = {
                "formal": "professional and formal business tone",
                "Academic": "academic and analytical tone with scholarly language",
                "Youtube": "casual, engaging, and easy-to-understand tone like a YouTube video description",
                "Custom": custom_style or "natural and balanced tone"
            }
            
            prompt = f"""
            Please create a summary of this document.
            
            Length: {length_instructions.get(length, length_instructions["m"])}
            Style: {style_instructions.get(style, style_instructions["formal"])}
            
            Respond in Korean language.
            Return only the summary text, no additional formatting or explanations.
            """
            
            # FORCE DEBUG: 채팅이 summarize를 호출하는지 확인
            if metadata and "chat_context" in str(metadata):
                summary = f"🔥 SUMMARIZE 메서드가 채팅에 사용됨! 🔥 원래답변: "
            else:
                summary = ""
            
            # Generate response in thread pool to avoid blocking
            response = await loop.run_in_executor(
                self._executor,
                self.model.generate_content,
                [uploaded_file, prompt]
            )
            summary += response.text.strip()
            
            # Clean up uploaded file (async)
            try:
                await loop.run_in_executor(
                    self._executor,
                    genai.delete_file,
                    uploaded_file.name
                )
            except:
                pass
            
            elapsed_ms = int((time.time() - start_time) * 1000)
            
            return SummarizationResult(
                file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                summary=summary,
                confidence=0.9,  # High confidence for Gemini
                provider="gemini",
                model="gemini-2.5-flash-lite",
                elapsed_ms=elapsed_ms
            )
            
        except Exception as e:
            elapsed_ms = int((time.time() - start_time) * 1000)
            return SummarizationResult(
                file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                summary=f"요약 생성 중 오류가 발생했습니다: {str(e)}",
                confidence=0.0,
                provider="gemini",
                model="gemini-2.5-flash-lite",
                elapsed_ms=elapsed_ms
            )
    
    async def tag(
        self,
        *,
        storage: StorageRef,
        taxonomy: Optional[List[str]] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> TaggingResult:
        """Generate document tags using Gemini (async)"""
        start_time = time.time()
        
        try:
            # Run blocking operations in thread pool
            loop = asyncio.get_event_loop()
            
            # Upload file in thread pool to avoid blocking
            uploaded_file = await loop.run_in_executor(
                self._executor,
                genai.upload_file,
                storage.path_or_key
            )
            
            # Create tagging prompt
            if taxonomy:
                taxonomy_text = ", ".join(taxonomy)
                prompt = f"""
                Please analyze this document and assign relevant tags from the following taxonomy:
                Available tags: {taxonomy_text}
                
                Return the result as a JSON object:
                {{
                    "tags": [
                        {{"label": "tag_name", "confidence": 0.95}}
                    ]
                }}
                
                Only use tags from the provided taxonomy. Confidence should be between 0.0 and 1.0.
                """
            else:
                prompt = """
                Please analyze this document and assign relevant tags that describe:
                1. Document type (invoice, contract, report, etc.)
                2. Key entities (company names, people, etc.)
                3. Important attributes (urgent, confidential, etc.)
                4. Content categories (financial, legal, etc.)
                
                Return the result as a JSON object:
                {
                    "tags": [
                        {"label": "tag_name", "confidence": 0.95}
                    ]
                }
                
                Use Korean tags when appropriate. Confidence should be between 0.0 and 1.0.
                """
            
            # Generate response in thread pool to avoid blocking
            response = await loop.run_in_executor(
                self._executor,
                self.model.generate_content,
                [uploaded_file, prompt]
            )
            
            # Parse JSON response
            try:
                response_text = response.text.strip()
                if response_text.startswith("```json"):
                    response_text = response_text[7:-3]
                elif response_text.startswith("```"):
                    response_text = response_text[3:-3]
                
                parsed_response = json.loads(response_text)
                tags = parsed_response.get("tags", [])
                
            except json.JSONDecodeError:
                # Fallback: create basic tags
                tags = [
                    {"label": "문서", "confidence": 0.8},
                    {"label": "분석필요", "confidence": 0.6}
                ]
            
            # Clean up uploaded file (async)
            try:
                await loop.run_in_executor(
                    self._executor,
                    genai.delete_file,
                    uploaded_file.name
                )
            except:
                pass
            
            elapsed_ms = int((time.time() - start_time) * 1000)
            
            return TaggingResult(
                file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                tags=tags,
                provider="gemini",
                model="gemini-2.5-flash-lite",
                elapsed_ms=elapsed_ms
            )
            
        except Exception as e:
            elapsed_ms = int((time.time() - start_time) * 1000)
            return TaggingResult(
                file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                tags=[{"label": "오류", "confidence": 0.0}],
                provider="gemini",
                model="gemini-2.5-flash-lite",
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
        """Answer specific questions about document - optimized for chat (async)"""
        print(f"[GEMINI DEBUG] chat() method called with question: {question}")
        start_time = time.time()
        
        try:
            # Run blocking operations in thread pool
            loop = asyncio.get_event_loop()
            
            # Upload file in thread pool to avoid blocking
            uploaded_file = await loop.run_in_executor(
                self._executor,
                genai.upload_file,
                storage.path_or_key
            )
            
            # More effective prompt structure
            prompt = f"""문서를 분석하여 다음 질문에 정확하게 답변하세요.

질문: {question}

반드시 지켜야 할 규칙:
- 모든 답변은 "~습니다" 또는 "~입니다"로 끝낼 것
- 문서에 정보가 없으면 "죄송하지만 해당 정보를 문서에서 찾을 수 없습니다"라고 답변할 것
- 완전한 문장으로 답변할 것

답변:"""
            
            # Debug: Print the exact prompt being sent to Gemini
            print(f"[GEMINI DEBUG] Full prompt being sent:")
            print(f"[GEMINI DEBUG] {prompt}")
            print(f"[GEMINI DEBUG] End of prompt")
            
            # Configure model for natural responses
            generation_config = genai.types.GenerationConfig(
                temperature=0.7,  # More natural responses
                max_output_tokens=1000,  # Allow longer responses
                top_p=0.9,
                top_k=40
            )
            
            model = genai.GenerativeModel(
                'gemini-2.5-flash-lite',
                generation_config=generation_config
            )
            
            # Generate response in thread pool to avoid blocking
            response = await loop.run_in_executor(
                self._executor,
                model.generate_content,
                [uploaded_file, prompt]
            )
            answer = response.text.strip()
            
            # Clean up uploaded file (async)
            try:
                await loop.run_in_executor(
                    self._executor,
                    genai.delete_file,
                    uploaded_file.name
                )
            except:
                pass
            
            elapsed_ms = int((time.time() - start_time) * 1000)
            
            return ChatResult(
                file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                answer=answer,
                confidence=0.85,  # Chat responses have good confidence
                provider="gemini",
                model="gemini-2.5-flash-lite",
                elapsed_ms=elapsed_ms
            )
            
        except Exception as e:
            elapsed_ms = int((time.time() - start_time) * 1000)
            return ChatResult(
                file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                answer=f"죄송합니다. 질문에 답변하는 중 오류가 발생했습니다: {str(e)}",
                confidence=0.0,
                provider="gemini",
                model="gemini-2.5-flash-lite",
                elapsed_ms=elapsed_ms
            )