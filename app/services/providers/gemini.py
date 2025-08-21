import os
import time
import json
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
    FieldItem
)


class GeminiProvider:
    """Real Gemini AI provider implementation"""
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        if not self.api_key:
            raise ValueError("GEMINI_API_KEY not found in environment")
        
        genai.configure(api_key=self.api_key)
        self.model = genai.GenerativeModel('gemini-2.0-flash-exp')
    
    def _load_file_from_storage(self, storage: StorageRef) -> bytes:
        """Load file from storage (local or MinIO)"""
        if storage.storage_type == "local":
            with open(storage.path_or_key, "rb") as f:
                return f.read()
        else:
            # TODO: Implement MinIO file loading
            raise NotImplementedError("MinIO loading not yet implemented")
    
    def extract(
        self,
        *,
        storage: StorageRef,
        page_range: Optional[PageRange] = None,
        schema: Optional[List[str]] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> ExtractionResult:
        """Extract structured data from document using Gemini"""
        start_time = time.time()
        
        try:
            # Simple direct file upload - exactly what works in Swagger
            uploaded_file = genai.upload_file(storage.path_or_key)
            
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
            
            # Generate response
            response = self.model.generate_content([uploaded_file, prompt])
            
            # Parse response
            try:
                response_text = response.text.strip()
                if response_text.startswith("```json"):
                    response_text = response_text[7:-3]
                elif response_text.startswith("```"):
                    response_text = response_text[3:-3]
                
                parsed_response = json.loads(response_text)
                extracted_fields = parsed_response.get("extracted_fields", [])
                
                # Convert to FieldItem objects
                fields = []
                for field_data in extracted_fields:
                    field = FieldItem(
                        key=field_data.get("key", ""),
                        value=field_data.get("value"),
                        confidence=field_data.get("confidence", 0.8),
                        page=field_data.get("page", 1)
                    )
                    fields.append(field)
                
                # If no fields extracted, show raw response for debugging
                if not fields:
                    fields = [
                        FieldItem(
                            key="debug_response",
                            value=response.text[:500],
                            confidence=0.1,
                            page=1
                        )
                    ]
                
            except json.JSONDecodeError as e:
                # Fallback: show raw response
                fields = [
                    FieldItem(
                        key="raw_response",
                        value=response.text[:500],
                        confidence=0.1,
                        page=1
                    )
                ]
                parsed_response = {"error": f"JSON parse error: {str(e)}", "raw_response": response.text}
            
            # Clean up uploaded file
            try:
                genai.delete_file(uploaded_file.name)
            except:
                pass
            
            elapsed_ms = int((time.time() - start_time) * 1000)
            
            return ExtractionResult(
                file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                fields=fields,
                raw_json=parsed_response,
                provider="gemini",
                model="gemini-2.0-flash-exp",
                elapsed_ms=elapsed_ms
            )
            
        except Exception as e:
            elapsed_ms = int((time.time() - start_time) * 1000)
            return ExtractionResult(
                file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                fields=[
                    FieldItem(
                        key="error",
                        value=str(e),
                        confidence=0.0,
                        page=1
                    )
                ],
                raw_json={"error": str(e)},
                provider="gemini",
                model="gemini-2.0-flash-exp",
                elapsed_ms=elapsed_ms
            )
    
    def summarize(
        self,
        *,
        storage: StorageRef,
        length: str,
        style: str,
        custom_style: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> SummarizationResult:
        """Generate document summary using Gemini"""
        start_time = time.time()
        
        try:
            # Simple direct file upload - same as extract method that works
            print(f"[GEMINI DEBUG] Summarize - Uploading file: {storage.path_or_key}")
            # Check if file exists and get basic info
            import os
            if os.path.exists(storage.path_or_key):
                file_size = os.path.getsize(storage.path_or_key)
                print(f"[GEMINI DEBUG] File exists, size: {file_size} bytes")
            else:
                print(f"[GEMINI DEBUG] File does not exist!")
                
            uploaded_file = genai.upload_file(storage.path_or_key)
            print(f"[GEMINI DEBUG] Summarize - File uploaded successfully: {uploaded_file.name}")
            print(f"[GEMINI DEBUG] Summarize - Custom style: {custom_style[:100] if custom_style else None}")
            
            # Add unique identifier to prevent caching issues
            prompt_with_id = f"Document ID: {metadata.get('file_id', 'unknown') if metadata else 'unknown'}\n\n{custom_style or prompt}"
            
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
            
            base_prompt = f"""
            Please create a summary of this document.
            
            Length: {length_instructions.get(length, length_instructions["m"])}
            Style: {style_instructions.get(style, style_instructions["formal"])}
            
            Respond in Korean language.
            Return only the summary text, no additional formatting or explanations.
            """
            
            prompt = prompt_with_id if custom_style else f"Document ID: {metadata.get('file_id', 'unknown') if metadata else 'unknown'}\n\n{base_prompt}"
            
            # Generate response
            response = self.model.generate_content([uploaded_file, prompt])
            summary = response.text.strip()
            
            # Clean up uploaded file
            try:
                genai.delete_file(uploaded_file.name)
            except:
                pass
            
            elapsed_ms = int((time.time() - start_time) * 1000)
            
            return SummarizationResult(
                file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                summary=summary,
                confidence=0.9,  # High confidence for Gemini
                provider="gemini",
                model="gemini-2.0-flash-exp",
                elapsed_ms=elapsed_ms
            )
            
        except Exception as e:
            elapsed_ms = int((time.time() - start_time) * 1000)
            return SummarizationResult(
                file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                summary=f"요약 생성 중 오류가 발생했습니다: {str(e)}",
                confidence=0.0,
                provider="gemini",
                model="gemini-2.0-flash-exp",
                elapsed_ms=elapsed_ms
            )
    
    def tag(
        self,
        *,
        storage: StorageRef,
        taxonomy: Optional[List[str]] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> TaggingResult:
        """Generate document tags using Gemini"""
        start_time = time.time()
        
        try:
            # Simple direct file upload - same as extract method that works
            uploaded_file = genai.upload_file(storage.path_or_key)
            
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
            
            # Generate response
            response = self.model.generate_content([uploaded_file, prompt])
            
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
            
            # Clean up uploaded file
            try:
                genai.delete_file(uploaded_file.name)
            except:
                pass
            
            elapsed_ms = int((time.time() - start_time) * 1000)
            
            return TaggingResult(
                file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                tags=tags,
                provider="gemini",
                model="gemini-2.0-flash-exp",
                elapsed_ms=elapsed_ms
            )
            
        except Exception as e:
            elapsed_ms = int((time.time() - start_time) * 1000)
            return TaggingResult(
                file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                tags=[{"label": "오류", "confidence": 0.0}],
                provider="gemini",
                model="gemini-2.0-flash-exp",
                elapsed_ms=elapsed_ms
            )