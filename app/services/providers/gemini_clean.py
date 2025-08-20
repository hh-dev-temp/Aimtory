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
            # Load PDF file
            file_bytes = self._load_file_from_storage(storage)
            
            # Try different upload methods
            try:
                # Method 1: Try with file path directly
                uploaded_file = genai.upload_file(storage.path_or_key)
            except Exception as e1:
                try:
                    # Method 2: Try with BytesIO
                    from io import BytesIO
                    file_obj = BytesIO(file_bytes)
                    uploaded_file = genai.upload_file(file_obj, mime_type="application/pdf")
                except Exception as e2:
                    # Return error details
                    return ExtractionResult(
                        file_id=metadata.get("file_id", "unknown") if metadata else "unknown",
                        fields=[
                            FieldItem(
                                key="upload_error",
                                value=f"Method 1: {str(e1)}, Method 2: {str(e2)}",
                                confidence=0.0,
                                page=1
                            )
                        ],
                        raw_json={"upload_error": f"Both methods failed: {e1}, {e2}"},
                        provider="gemini",
                        model="gemini-2.0-flash-exp",
                        elapsed_ms=int((time.time() - start_time) * 1000)
                    )
            
            # Create extraction prompt - SIMPLE AND DIRECT
            prompt = """
            Analyze this document and extract ALL the information you can find.
            
            Return the result as a JSON object with this EXACT structure:
            {
                "extracted_fields": [
                    {"key": "field_name", "value": "actual_value", "confidence": 0.95, "page": 1}
                ]
            }
            
            Extract everything you see: dates, numbers, names, addresses, amounts, etc.
            Be very thorough. If you see text, extract it.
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
                        key=field_data.get("key", "unknown"),
                        value=field_data.get("value"),
                        confidence=field_data.get("confidence", 0.8),
                        page=field_data.get("page", 1)
                    )
                    fields.append(field)
                
                # If no fields found, create debug field with raw response
                if not fields:
                    fields = [
                        FieldItem(
                            key="debug_response",
                            value=response.text[:500],  # First 500 chars
                            confidence=0.1,
                            page=1
                        )
                    ]
                
            except json.JSONDecodeError as e:
                # Fallback: show raw response
                fields = [
                    FieldItem(
                        key="raw_gemini_response",
                        value=response.text[:500],
                        confidence=0.1,
                        page=1
                    )
                ]
                parsed_response = {"json_error": str(e), "raw": response.text}
            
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
                        key="extraction_error",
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
    
    def summarize(self, **kwargs) -> SummarizationResult:
        # Keep existing summarization code
        pass
    
    def tag(self, **kwargs) -> TaggingResult:
        # Keep existing tagging code  
        pass