from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from datetime import datetime
import httpx
import json
import logging
import asyncio

router = APIRouter()
logger = logging.getLogger(__name__)

# Request/Response models
class ExternalEndpoint(BaseModel):
    url: str
    headers: Optional[Dict[str, str]] = None
    timeout: int = Field(default=30, description="Timeout in seconds")

class SendExtractionRequest(BaseModel):
    """Request to send extraction results to external API"""
    document_id: str
    extracted_fields: List[Dict[str, Any]]
    endpoints: List[ExternalEndpoint]
    metadata: Optional[Dict[str, Any]] = Field(default={}, description="Additional metadata to include")
    
class SendSummaryRequest(BaseModel):
    """Request to send summary results to external API"""
    document_id: str
    summary_text: str
    endpoints: List[ExternalEndpoint]
    metadata: Optional[Dict[str, Any]] = Field(default={}, description="Additional metadata to include")

class SendTagsRequest(BaseModel):
    """Request to send tagging results to external API"""
    document_id: str
    tags: List[Dict[str, Any]]
    endpoints: List[ExternalEndpoint]
    metadata: Optional[Dict[str, Any]] = Field(default={}, description="Additional metadata to include")

class TransmissionResult(BaseModel):
    endpoint: str
    status: str  # "success" | "failed"
    status_code: Optional[int] = None
    response: Optional[str] = None
    error: Optional[str] = None

class SendResponse(BaseModel):
    document_id: str
    transmission_id: str
    results: List[TransmissionResult]
    total_endpoints: int
    successful: int
    failed: int

async def send_to_endpoint(
    endpoint: ExternalEndpoint,
    payload: Dict[str, Any]
) -> TransmissionResult:
    """Send data to a single external endpoint"""
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                endpoint.url,
                json=payload,
                headers=endpoint.headers or {},
                timeout=endpoint.timeout
            )
            
            return TransmissionResult(
                endpoint=endpoint.url,
                status="success" if response.status_code < 400 else "failed",
                status_code=response.status_code,
                response=response.text[:500]  # Limit response size
            )
    except httpx.TimeoutException:
        return TransmissionResult(
            endpoint=endpoint.url,
            status="failed",
            error="Request timeout"
        )
    except Exception as e:
        return TransmissionResult(
            endpoint=endpoint.url,
            status="failed",
            error=str(e)
        )

@router.post("/send/extraction", response_model=SendResponse)
async def send_extraction_to_external(request: SendExtractionRequest):
    """Send extraction results to external API endpoints"""
    try:
        transmission_id = f"tx_{request.document_id}_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
        
        # Prepare payload with client spec metadata
        payload = {
            "document_id": request.document_id,
            "extracted_fields": request.extracted_fields,
            "metadata": {
                "request_time": datetime.utcnow().isoformat(),
                "transmission_id": transmission_id,
                **request.metadata  # Include user_id, username, user_role, etc.
            }
        }
        
        # Send to all endpoints concurrently
        tasks = [
            send_to_endpoint(endpoint, payload)
            for endpoint in request.endpoints
        ]
        results = await asyncio.gather(*tasks)
        
        # Count successes and failures
        successful = sum(1 for r in results if r.status == "success")
        failed = sum(1 for r in results if r.status == "failed")
        
        logger.info(f"Sent extraction for {request.document_id} to {len(request.endpoints)} endpoints: {successful} successful, {failed} failed")
        
        return SendResponse(
            document_id=request.document_id,
            transmission_id=transmission_id,
            results=results,
            total_endpoints=len(request.endpoints),
            successful=successful,
            failed=failed
        )
        
    except Exception as e:
        logger.error(f"Failed to send extraction data: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"External transmission failed: {str(e)}")

@router.post("/send/summary", response_model=SendResponse)
async def send_summary_to_external(request: SendSummaryRequest):
    """Send summary results to external API endpoints"""
    try:
        transmission_id = f"tx_{request.document_id}_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
        
        # Prepare payload
        payload = {
            "document_id": request.document_id,
            "summary": request.summary_text,
            "metadata": {
                "request_time": datetime.utcnow().isoformat(),
                "transmission_id": transmission_id,
                **request.metadata
            }
        }
        
        # Send to all endpoints concurrently
        tasks = [
            send_to_endpoint(endpoint, payload)
            for endpoint in request.endpoints
        ]
        results = await asyncio.gather(*tasks)
        
        successful = sum(1 for r in results if r.status == "success")
        failed = sum(1 for r in results if r.status == "failed")
        
        logger.info(f"Sent summary for {request.document_id} to {len(request.endpoints)} endpoints: {successful} successful, {failed} failed")
        
        return SendResponse(
            document_id=request.document_id,
            transmission_id=transmission_id,
            results=results,
            total_endpoints=len(request.endpoints),
            successful=successful,
            failed=failed
        )
        
    except Exception as e:
        logger.error(f"Failed to send summary data: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"External transmission failed: {str(e)}")

@router.post("/send/tags", response_model=SendResponse)
async def send_tags_to_external(request: SendTagsRequest):
    """Send tagging results to external API endpoints"""
    try:
        transmission_id = f"tx_{request.document_id}_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
        
        # Prepare payload
        payload = {
            "document_id": request.document_id,
            "tags": request.tags,
            "metadata": {
                "request_time": datetime.utcnow().isoformat(),
                "transmission_id": transmission_id,
                **request.metadata
            }
        }
        
        # Send to all endpoints concurrently
        tasks = [
            send_to_endpoint(endpoint, payload)
            for endpoint in request.endpoints
        ]
        results = await asyncio.gather(*tasks)
        
        successful = sum(1 for r in results if r.status == "success")
        failed = sum(1 for r in results if r.status == "failed")
        
        logger.info(f"Sent tags for {request.document_id} to {len(request.endpoints)} endpoints: {successful} successful, {failed} failed")
        
        return SendResponse(
            document_id=request.document_id,
            transmission_id=transmission_id,
            results=results,
            total_endpoints=len(request.endpoints),
            successful=successful,
            failed=failed
        )
        
    except Exception as e:
        logger.error(f"Failed to send tagging data: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"External transmission failed: {str(e)}")

@router.post("/send/combined")
async def send_combined_to_external(
    document_id: str,
    extraction_fields: Optional[List[Dict[str, Any]]] = None,
    summary_text: Optional[str] = None,
    tags: Optional[List[Dict[str, Any]]] = None,
    endpoints: List[ExternalEndpoint] = [],
    metadata: Optional[Dict[str, Any]] = None
):
    """Send combined results (extraction + summary + tags) to external API endpoints"""
    try:
        transmission_id = f"tx_{document_id}_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
        
        # Build combined payload
        payload = {
            "document_id": document_id,
            "metadata": {
                "request_time": datetime.utcnow().isoformat(),
                "transmission_id": transmission_id,
                **(metadata or {})
            }
        }
        
        if extraction_fields is not None:
            payload["extracted_fields"] = extraction_fields
        if summary_text is not None:
            payload["summary"] = summary_text
        if tags is not None:
            payload["tags"] = tags
        
        # Send to all endpoints concurrently
        tasks = [
            send_to_endpoint(endpoint, payload)
            for endpoint in endpoints
        ]
        results = await asyncio.gather(*tasks)
        
        successful = sum(1 for r in results if r.status == "success")
        failed = sum(1 for r in results if r.status == "failed")
        
        logger.info(f"Sent combined data for {document_id} to {len(endpoints)} endpoints: {successful} successful, {failed} failed")
        
        return SendResponse(
            document_id=document_id,
            transmission_id=transmission_id,
            results=results,
            total_endpoints=len(endpoints),
            successful=successful,
            failed=failed
        )
        
    except Exception as e:
        logger.error(f"Failed to send combined data: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"External transmission failed: {str(e)}")