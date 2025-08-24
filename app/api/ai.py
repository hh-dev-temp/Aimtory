from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from datetime import datetime
import uuid
import asyncio
import logging
import time

from app.services.ai_provider import (
    get_provider,
    StorageRef, 
    PageRange,
    ExtractionResult as AIExtractionResult,
    SummarizationResult as AISummarizationResult,
    TaggingResult as AITaggingResult
)
from ..database.repositories import job_repo, result_repo, document_repo
from ..models.documents import ProcessingJob, OperationType, JobStatus
from ..models.documents import ExtractionResult
from ..models.documents import SummarizationResult  
from ..models.documents import TaggingResult
from ..utils.exceptions import (
    DocumentNotFoundError,
    AIProviderError,
    InvalidFileFormatError,
    ProcessingTimeoutError,
    ValidationError,
    handle_provider_exception
)

router = APIRouter()

# Mock data for jobs endpoint
mock_jobs = []

# Request models
class ExtractRequest(BaseModel):
    file_id: str
    storage: StorageRef
    provider: str = Field(default="local", description="AI provider to use")
    model: Optional[str] = Field(default=None, description="Specific model to use")
    page_range: Optional[PageRange] = None
    schema_id: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None

class SummarizeRequest(BaseModel):
    file_id: str
    storage: StorageRef
    provider: str = Field(default="local", description="AI provider to use")
    model: Optional[str] = Field(default=None, description="Specific model to use")
    length: str = Field(default="m", description="Summary length: s/m/l")
    style: str = Field(default="Formal", description="Summary style: Formal/Academic/Youtube/Custom")  # Client spec: summary style
    custom_style: Optional[str] = Field(default=None, description="Custom style description when style=Custom")
    metadata: Optional[Dict[str, Any]] = None

class TagRequest(BaseModel):
    file_id: str
    storage: StorageRef
    provider: str = Field(default="local", description="AI provider to use")
    model: Optional[str] = Field(default=None, description="Specific model to use")
    taxonomy: Optional[List[str]] = None
    metadata: Optional[Dict[str, Any]] = None

# Batch processing models
class BatchExtractRequest(BaseModel):
    document_ids: List[str]
    provider: str = Field(default="local", description="AI provider to use")
    model: Optional[str] = None
    schema_id: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None

class BatchSummarizeRequest(BaseModel):
    document_ids: List[str]
    provider: str = Field(default="local", description="AI provider to use")
    model: Optional[str] = None
    length: str = Field(default="m", description="Summary length: s/m/l")
    style: str = Field(default="formal", description="Summary style: formal/Academic/Youtube/Custom")
    custom_style: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None

class BatchTagRequest(BaseModel):
    document_ids: List[str]
    provider: str = Field(default="local", description="AI provider to use")
    model: Optional[str] = None
    taxonomy: Optional[List[str]] = None
    metadata: Optional[Dict[str, Any]] = None

class BatchOperationResponse(BaseModel):
    batch_id: str
    operation: str
    document_count: int
    status: str
    message: str

# Response models
class ExtractResponse(BaseModel):
    extraction_id: str
    status: str
    result: ExtractionResult

class SummarizeResponse(BaseModel):
    summary_id: str
    status: str
    result: SummarizationResult

class TagResponse(BaseModel):
    tag_id: str
    status: str
    result: TaggingResult

class JobItem(BaseModel):
    job_id: str
    file_id: str
    action: str
    status: str
    provider: str
    model: Optional[str]
    created_at: datetime
    completed_at: Optional[datetime]
    confidence_avg: Optional[float]
    filename: Optional[str]

class JobsResponse(BaseModel):
    jobs: List[JobItem]
    total: int
    page: int
    page_size: int

# Database-ready job tracking (with mock fallback)

def create_job_record(document_id: str, operation_type: OperationType, provider: str, 
                     model: Optional[str] = None, **config) -> ProcessingJob:
    """Create a new processing job record"""
    job = ProcessingJob(
        document_id=document_id,
        operation_type=operation_type,
        status=JobStatus.IN_PROGRESS,
        provider=provider,
        model=model,
        started_at=datetime.utcnow(),
        **config  # Additional configuration (schema_id, length, style, etc.)
    )
    
    # Try database first, fallback to mock
    result = job_repo.create(job)
    if result is None:
        mock_result = job_repo.create_mock(job)
        return mock_result
    return result

def complete_job_record(job: ProcessingJob, confidence: Optional[float] = None, 
                       error_message: Optional[str] = None) -> ProcessingJob:
    """Mark job as completed or failed"""
    if job is None:
        # Safety fallback: create a minimal job if None was passed
        job = ProcessingJob(
            document_id="unknown",
            operation_type=OperationType.SUMMARIZE,
            status=JobStatus.COMPLETED,
            provider="unknown",
            started_at=datetime.utcnow(),
            completed_at=datetime.utcnow()
        )
    
    job.completed_at = datetime.utcnow()
    job.processing_duration = int((job.completed_at - job.started_at).total_seconds()) if job.started_at else None
    job.status = JobStatus.FAILED if error_message else JobStatus.COMPLETED
    job.confidence_avg = confidence
    job.error_message = error_message
    
    # Update in storage (database or mock)
    # Note: For now, we create new records. In production, we'd update existing ones.
    return job


@router.post("/extract")
async def extract_document(request: ExtractRequest):
    """Extract structured data from document using AI provider"""
    start_time = time.time()
    logger = logging.getLogger(__name__)
    
    try:
        # Validate request
        if not request.file_id:
            raise ValidationError("file_id", request.file_id, "File ID cannot be empty")
        
        if not request.storage or not request.storage.path_or_key:
            raise ValidationError("storage", request.storage, "Storage path cannot be empty")
        
        # Check if file exists and is accessible
        import os
        if request.storage.storage_type == "local":
            if not os.path.exists(request.storage.path_or_key):
                raise DocumentNotFoundError(request.file_id, {
                    "storage_path": request.storage.path_or_key,
                    "storage_type": request.storage.storage_type
                })
            
            # Check file size (max 50MB)
            file_size = os.path.getsize(request.storage.path_or_key)
            max_size = 50 * 1024 * 1024  # 50MB
            if file_size > max_size:
                from ..utils.exceptions import FileTooLargeError
                raise FileTooLargeError(
                    request.storage.path_or_key,
                    file_size,
                    max_size
                )
        
        logger.info(f"Starting extraction for file {request.file_id} with provider {request.provider}")
        
        # Get AI provider and process document
        try:
            provider = get_provider(request.provider)
        except Exception as e:
            raise AIProviderError(request.provider, "initialization", str(e))
        
        # Create job record
        job = create_job_record(
            document_id=request.file_id,
            operation_type=OperationType.EXTRACT,
            provider=request.provider,
            model=request.model
        )
        
        # Mark document as processing IMMEDIATELY
        document_repo.update(request.file_id, extraction_status="IN_PROGRESS")
        if not document_repo.get_by_id(request.file_id):  # Fallback to mock if needed
            document_repo.update_mock(request.file_id, extraction_status="IN_PROGRESS")
        
        try:
            result = await provider.extract(
                storage=request.storage,
                metadata={"file_id": request.file_id}
            )
        except Exception as e:
            # Mark job as failed
            complete_job_record(job, error_message=str(e))
            # Handle provider-specific errors
            raise handle_provider_exception(request.provider, "extraction", e)
        
        # Validate results
        if not result or not hasattr(result, 'fields'):
            raise AIProviderError(request.provider, "extraction", "No fields returned from provider")
        
        if not result.fields:
            logger.warning(f"No fields extracted from document {request.file_id}")
        
        # Calculate processing time
        processing_time = time.time() - start_time
        
        # Complete job record
        confidence = sum(field.get('confidence', 0.8) for field in result.fields) / max(len(result.fields), 1)
        complete_job_record(job, confidence)
        
        # Store extraction result in database/mock storage
        extraction_result = ExtractionResult(
            job_id=job.job_id,
            document_id=request.file_id,
            extracted_fields=result.fields,
            field_count=len(result.fields),
            average_confidence=confidence,
            schema_used=request.schema_id
        )
        
        # Try to save result
        saved_result = result_repo.create_extraction(extraction_result)
        if saved_result is None:
            # Fallback to mock storage
            saved_result = result_repo.create_extraction_mock(extraction_result)
        
        # Update document extraction status and confidence (NOT overall status)
        updated_doc = document_repo.update(request.file_id,
            extraction_status="COMPLETED",
            extraction_confidence=confidence
        )
        if updated_doc is None:
            # Fallback to mock storage
            mock_result = document_repo.update_mock(request.file_id,
                extraction_status="COMPLETED",
                extraction_confidence=confidence
            )
        
        # Return structured response
        extraction_id = saved_result.result_id
        response_data = {
            "extraction_id": extraction_id,
            "status": "COMPLETED",
            "processing_time_ms": int(processing_time * 1000),
            "result": {
                "result_id": extraction_id,
                "document_id": result.file_id,
                "extracted_fields": result.fields,
                "job_id": job.job_id,
                "field_count": len(result.fields),
                "average_confidence": confidence
            }
        }
        
        logger.info(f"Extraction completed for {request.file_id}: {len(result.fields)} fields in {processing_time:.2f}s")
        return response_data
        
    except (DocumentNotFoundError, AIProviderError, InvalidFileFormatError, 
            ProcessingTimeoutError, ValidationError) as e:
        # Re-raise structured exceptions
        raise e
    except Exception as e:
        # Catch-all for unexpected errors
        logger.error(f"Unexpected error during extraction: {str(e)}", exc_info=True)
        raise AIProviderError("unknown", "extraction", f"Unexpected error: {str(e)}")

@router.post("/summarize")
async def summarize_document(request: SummarizeRequest):
    """Generate document summary with improved error handling"""
    start_time = time.time()
    logger = logging.getLogger(__name__)
    
    try:
        # Validate request
        if not request.file_id:
            raise ValidationError("file_id", request.file_id, "File ID cannot be empty")
        
        if request.length not in ["s", "m", "l"]:
            raise ValidationError("length", request.length, "Length must be 's', 'm', or 'l'")
        
        if request.style not in ["Formal", "Academic", "Youtube", "Custom"]:
            raise ValidationError("style", request.style, "Invalid summary style")
        
        if request.style == "Custom" and not request.custom_style:
            raise ValidationError("custom_style", request.custom_style, "Custom style description required when style is 'Custom'")
        
        # Check file exists
        import os
        if request.storage.storage_type == "local" and not os.path.exists(request.storage.path_or_key):
            raise DocumentNotFoundError(request.file_id, {
                "storage_path": request.storage.path_or_key
            })
        
        logger.info(f"Starting summarization for file {request.file_id} with style {request.style}")
        
        # Create job record FIRST
        job = create_job_record(
            document_id=request.file_id,
            operation_type=OperationType.SUMMARIZE,
            provider=request.provider,
            model=request.model,
            summary_length=request.length,
            summary_style=request.style,
            custom_style_instruction=request.custom_style
        )
        
        # Mark document as processing IMMEDIATELY (BEFORE actual processing)
        document_repo.update(request.file_id, summary_status="IN_PROGRESS")
        if not document_repo.get_by_id(request.file_id):  # Fallback to mock if needed
            document_repo.update_mock(request.file_id, summary_status="IN_PROGRESS")
        
        # Get AI provider and process document
        try:
            provider = get_provider(request.provider)
        except Exception as e:
            raise AIProviderError(request.provider, "initialization", str(e))
        
        try:
            result = await provider.summarize(
                storage=request.storage,
                length=request.length,
                style=request.style,
                custom_style=request.custom_style,
                metadata=request.metadata
            )
        except Exception as e:
            raise handle_provider_exception(request.provider, "summarization", e)
        
        # Validate results
        if not result or not hasattr(result, 'summary') or not result.summary:
            raise AIProviderError(request.provider, "summarization", "No summary generated")
        
        processing_time = time.time() - start_time
        
        # Complete job with confidence
        confidence = getattr(result, 'confidence', 0.9)
        complete_job_record(job, confidence)
        
        # Store summarization result
        word_count = len(result.summary.split())
        summarization_result = SummarizationResult(
            job_id=job.job_id,
            document_id=request.file_id,
            summary_text=result.summary,
            word_count=word_count,
            confidence=confidence,
            length_setting=request.length,
            style_setting=request.style,
            custom_instruction=request.custom_style
        )
        
        # Try to save result
        saved_result = result_repo.create_summarization(summarization_result)
        if saved_result is None:
            # Fallback to mock storage
            saved_result = result_repo.create_summarization_mock(summarization_result)
        
        # Update document summarization status and confidence (NOT overall status)
        updated_doc = document_repo.update(request.file_id,
            summary_status="COMPLETED",
            summary_confidence=confidence
        )
        if updated_doc is None:
            # Fallback to mock storage
            document_repo.update_mock(request.file_id,
                summary_status="COMPLETED",
                summary_confidence=confidence
            )
        
        response_data = {
            "summary_id": saved_result.result_id,
            "status": "COMPLETED",
            "processing_time_ms": int(processing_time * 1000),
            "result": {
                "result_id": saved_result.result_id,
                "summary_text": result.summary,
                "confidence": confidence,
                "provider": getattr(result, 'provider', request.provider),
                "model": getattr(result, 'model', 'gemini-2.0-flash-exp'),
                "elapsed_ms": getattr(result, 'elapsed_ms', int(processing_time * 1000))
            }
        }
        
        logger.info(f"Summarization completed for {request.file_id} in {processing_time:.2f}s")
        return response_data
        
    except (DocumentNotFoundError, AIProviderError, InvalidFileFormatError, 
            ProcessingTimeoutError, ValidationError) as e:
        raise e
    except Exception as e:
        logger.error(f"Unexpected error during summarization: {str(e)}", exc_info=True)
        raise AIProviderError("unknown", "summarization", f"Unexpected error: {str(e)}")

@router.post("/tag")
async def tag_document(request: TagRequest):
    """Generate document tags with improved error handling"""
    start_time = time.time()
    logger = logging.getLogger(__name__)
    
    try:
        # Validate request
        if not request.file_id:
            raise ValidationError("file_id", request.file_id, "File ID cannot be empty")
        
        # Check file exists
        import os
        if request.storage.storage_type == "local" and not os.path.exists(request.storage.path_or_key):
            raise DocumentNotFoundError(request.file_id, {
                "storage_path": request.storage.path_or_key
            })
        
        logger.info(f"Starting tagging for file {request.file_id}")
        
        # Get AI provider and process document
        try:
            provider = get_provider(request.provider)
        except Exception as e:
            raise AIProviderError(request.provider, "initialization", str(e))
        
        try:
            result = await provider.tag(
                storage=request.storage,
                taxonomy=request.taxonomy,
                metadata=request.metadata
            )
        except Exception as e:
            raise handle_provider_exception(request.provider, "tagging", e)
        
        # Validate results
        if not result or not hasattr(result, 'tags'):
            raise AIProviderError(request.provider, "tagging", "No tags returned from provider")
        
        if not result.tags:
            logger.warning(f"No tags generated for document {request.file_id}")
        
        # Calculate confidence
        confidence_avg = sum(tag.get("confidence", 0) for tag in result.tags) / len(result.tags) if result.tags else 0
        processing_time = time.time() - start_time
        
        # Create job record
        job = create_job_record(
            document_id=request.file_id,
            operation_type=OperationType.TAG,
            provider=request.provider,
            model=request.model,
            tagging_taxonomy=request.taxonomy or []
        )
        
        # Mark document as processing IMMEDIATELY
        document_repo.update(request.file_id, tagging_status="IN_PROGRESS")
        if not document_repo.get_by_id(request.file_id):  # Fallback to mock if needed
            document_repo.update_mock(request.file_id, tagging_status="IN_PROGRESS")
        
        # Complete job
        complete_job_record(job, confidence_avg)
        
        # Store tagging result
        categories = list(set(tag.get("category", "general") for tag in result.tags))
        tagging_result = TaggingResult(
            job_id=job.job_id,
            document_id=request.file_id,
            tags=result.tags,
            tag_count=len(result.tags),
            categories_used=categories,
            average_confidence=confidence_avg,
            taxonomy_used=request.taxonomy or []
        )
        
        # Try to save result
        saved_result = result_repo.create_tagging(tagging_result)
        if saved_result is None:
            # Fallback to mock storage
            saved_result = result_repo.create_tagging_mock(tagging_result)
        
        # Update document tagging status and confidence (NOT overall status)
        updated_doc = document_repo.update(request.file_id,
            tagging_status="COMPLETED",
            tagging_confidence=confidence_avg
        )
        if updated_doc is None:
            # Fallback to mock storage
            document_repo.update_mock(request.file_id,
                tagging_status="COMPLETED",
                tagging_confidence=confidence_avg
            )
        
        response_data = {
            "tag_id": saved_result.result_id,
            "status": "COMPLETED",
            "processing_time_ms": int(processing_time * 1000),
            "result": {
                "result_id": saved_result.result_id,
                "tags": result.tags,
                "tag_count": len(result.tags),
                "average_confidence": confidence_avg,
                "provider": getattr(result, 'provider', request.provider),
                "model": getattr(result, 'model', 'gemini-2.0-flash-exp'),
                "elapsed_ms": getattr(result, 'elapsed_ms', int(processing_time * 1000))
            }
        }
        
        logger.info(f"Tagging completed for {request.file_id}: {len(result.tags)} tags in {processing_time:.2f}s")
        return response_data
        
    except (DocumentNotFoundError, AIProviderError, InvalidFileFormatError, 
            ProcessingTimeoutError, ValidationError) as e:
        raise e
    except Exception as e:
        logger.error(f"Unexpected error during tagging: {str(e)}", exc_info=True)
        raise AIProviderError("unknown", "tagging", f"Unexpected error: {str(e)}")

@router.get("/jobs", response_model=JobsResponse)
async def list_jobs(
    status: Optional[str] = None,
    document_id: Optional[str] = None,
    filename: Optional[str] = None,
    confidence_gte: Optional[float] = None,
    date_from: Optional[str] = None,
    page: int = 1,
    page_size: int = 20
):
    """List processing jobs with filters"""
    try:
        # Get jobs from repository (database or mock)
        if document_id:
            # Get jobs for specific document
            try:
                filtered_jobs = job_repo.list_by_document(document_id)
                if not filtered_jobs:
                    filtered_jobs = job_repo.list_by_document_mock(document_id)
            except:
                filtered_jobs = job_repo.list_by_document_mock(document_id)
            
            # Apply additional filters
            if status:
                filtered_jobs = [j for j in filtered_jobs if j.status.value == status]
            
            total = len(filtered_jobs)
        else:
            # Fallback to mock jobs with manual filtering
            filtered_jobs = mock_jobs.copy()
            
            if status:
                filtered_jobs = [j for j in filtered_jobs if j.status == status]
            
            if document_id:
                filtered_jobs = [j for j in filtered_jobs if j.document_id == document_id]
            
            total = len(filtered_jobs)
        
        if filename:
            filtered_jobs = [j for j in filtered_jobs if filename.lower() in (j.filename or "").lower()]
        
        if confidence_gte is not None:
            filtered_jobs = [j for j in filtered_jobs if (j.confidence_avg or 0) >= confidence_gte]
        
        if date_from:
            try:
                from_date = datetime.fromisoformat(date_from.replace('Z', '+00:00'))
                filtered_jobs = [j for j in filtered_jobs if j.created_at >= from_date]
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid date format")
        
        # Sort by created_at desc
        filtered_jobs.sort(key=lambda x: x.created_at, reverse=True)
        
        # Pagination
        total = len(filtered_jobs)
        start_idx = (page - 1) * page_size
        end_idx = start_idx + page_size
        paginated_jobs = filtered_jobs[start_idx:end_idx]
        
        return JobsResponse(
            jobs=paginated_jobs,
            total=total,
            page=page,
            page_size=page_size
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list jobs: {str(e)}")

@router.get("/jobs/{job_id}")
async def get_job(job_id: str):
    """Get specific job details"""
    job = next((j for j in mock_jobs if j.job_id == job_id), None)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job

# Endpoints to retrieve stored results
@router.get("/results/extraction/{document_id}")
async def get_extraction_result(document_id: str):
    """Get the latest extraction result for a document"""
    result = result_repo.get_latest_extraction(document_id)
    
    if not result:
        raise HTTPException(status_code=404, detail=f"No extraction results found for document {document_id}")
    
    return {
        "extraction_id": result.result_id,
        "status": "COMPLETED",
        "result": {
            "result_id": result.result_id,
            "document_id": result.document_id,
            "extracted_fields": result.extracted_fields,
            "job_id": result.job_id,
            "field_count": result.field_count,
            "average_confidence": result.average_confidence,
            "created_at": result.created_at.isoformat(),
            "is_edited": result.is_edited
        }
    }

@router.get("/results/summarization/{document_id}")
async def get_summarization_result(document_id: str):
    """Get the latest summarization result for a document"""
    result = result_repo.get_latest_summarization(document_id)
    
    if not result:
        raise HTTPException(status_code=404, detail=f"No summarization results found for document {document_id}")
    
    return {
        "summary_id": result.result_id,
        "status": "COMPLETED",
        "result": {
            "result_id": result.result_id,
            "summary_text": result.summary_text,
            "confidence": result.confidence,
            "word_count": result.word_count,
            "length_setting": result.length_setting,
            "style_setting": result.style_setting,
            "custom_instruction": result.custom_instruction,
            "created_at": result.created_at.isoformat(),
            "is_edited": result.is_edited
        }
    }

@router.get("/results/tagging/{document_id}")
async def get_tagging_result(document_id: str):
    """Get the latest tagging result for a document"""
    result = result_repo.get_latest_tagging(document_id)
    
    if not result:
        raise HTTPException(status_code=404, detail=f"No tagging results found for document {document_id}")
    
    return {
        "tag_id": result.result_id,
        "status": "COMPLETED",
        "result": {
            "result_id": result.result_id,
            "tags": result.tags,
            "tag_count": result.tag_count,
            "average_confidence": result.average_confidence,
            "categories_used": result.categories_used,
            "taxonomy_used": result.taxonomy_used,
            "created_at": result.created_at.isoformat(),
            "is_edited": result.is_edited
        }
    }

# Background processing functions
async def process_single_extraction(document_id: str, provider_name: str, model: Optional[str], 
                                   schema_id: Optional[str], metadata: Optional[Dict[str, Any]]):
    """Process a single document extraction in background"""
    try:
        # Mock storage reference (in production, get from document record)
        storage = StorageRef(storage_type="local", path_or_key=f"uploads/{document_id}.pdf")
        
        provider = get_provider(provider_name)
        
        # Load schema if provided
        schema_keys = None
        if schema_id:
            schema_keys = ["invoice_number", "total_amount", "issue_date"]  # Mock
        
        result = await provider.extract(
            storage=storage,
            schema=schema_keys,
            metadata={**(metadata or {}), "file_id": document_id}
        )
        
        # Update document status (mock)
        from app.api.documents import update_document_status
        update_document_status(
            document_id, 
            extraction_status="COMPLETED",
            status="EXTRACTED",
            confidence_avg=sum(f.confidence or 0 for f in result.fields) / len(result.fields) if result.fields else None
        )
        
        # Create job record
        job = create_job_record(
            document_id=document_id,
            operation_type=OperationType.EXTRACT,
            provider=result.provider,
            model=result.model
        )
        complete_job_record(job, sum(f.confidence or 0 for f in result.fields) / len(result.fields) if result.fields else None)
        
    except Exception as e:
        # Update document with error status
        from app.api.documents import update_document_status
        update_document_status(document_id, extraction_status="FAILED", status="ERROR")

# Batch processing endpoints
@router.post("/batch/extract", response_model=BatchOperationResponse)
async def batch_extract(request: BatchExtractRequest, background_tasks: BackgroundTasks):
    """Batch extraction for multiple documents"""
    try:
        batch_id = str(uuid.uuid4())
        
        # Start background processing for each document
        for document_id in request.document_ids:
            background_tasks.add_task(
                process_single_extraction,
                document_id=document_id,
                provider_name=request.provider,
                model=request.model,
                schema_id=request.schema_id,
                metadata=request.metadata
            )
            
            # Update document status to processing
            from app.api.documents import update_document_status
            update_document_status(document_id, extraction_status="IN_PROGRESS", status="EXTRACTING")
        
        return BatchOperationResponse(
            batch_id=batch_id,
            operation="extract",
            document_count=len(request.document_ids),
            status="STARTED",
            message=f"Batch extraction started for {len(request.document_ids)} documents"
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Batch extraction failed: {str(e)}")

@router.post("/batch/summarize", response_model=BatchOperationResponse)
async def batch_summarize(request: BatchSummarizeRequest, background_tasks: BackgroundTasks):
    """Batch summarization for multiple documents"""
    try:
        batch_id = str(uuid.uuid4())
        
        # Start background processing for each document
        for document_id in request.document_ids:
            background_tasks.add_task(
                process_single_summarization,
                document_id=document_id,
                provider_name=request.provider,
                model=request.model,
                length=request.length,
                style=request.style,
                custom_style=request.custom_style,
                metadata=request.metadata
            )
            
            # Update document status to processing
            from app.api.documents import update_document_status
            update_document_status(document_id, summary_status="IN_PROGRESS", status="SUMMARIZING")
        
        return BatchOperationResponse(
            batch_id=batch_id,
            operation="summarize",
            document_count=len(request.document_ids),
            status="STARTED",
            message=f"Batch summarization started for {len(request.document_ids)} documents"
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Batch summarization failed: {str(e)}")

@router.post("/batch/tag", response_model=BatchOperationResponse)
async def batch_tag(request: BatchTagRequest, background_tasks: BackgroundTasks):
    """Batch tagging for multiple documents"""
    try:
        batch_id = str(uuid.uuid4())
        
        # Start background processing for each document
        for document_id in request.document_ids:
            background_tasks.add_task(
                process_single_tagging,
                document_id=document_id,
                provider_name=request.provider,
                model=request.model,
                taxonomy=request.taxonomy,
                metadata=request.metadata
            )
            
            # Update document status to processing
            from app.api.documents import update_document_status
            update_document_status(document_id, tagging_status="IN_PROGRESS", status="TAGGING")
        
        return BatchOperationResponse(
            batch_id=batch_id,
            operation="tag",
            document_count=len(request.document_ids),
            status="STARTED",
            message=f"Batch tagging started for {len(request.document_ids)} documents"
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Batch tagging failed: {str(e)}")

async def process_single_summarization(document_id: str, provider_name: str, model: Optional[str],
                                     length: str, style: str, custom_style: Optional[str],
                                     metadata: Optional[Dict[str, Any]]):
    """Process a single document summarization in background"""
    try:
        storage = StorageRef(storage_type="local", path_or_key=f"uploads/{document_id}.pdf")
        provider = get_provider(provider_name)
        
        result = await provider.summarize(
            storage=storage,
            length=length,
            style=style,
            custom_style=custom_style,
            metadata={**(metadata or {}), "file_id": document_id}
        )
        
        from app.api.documents import update_document_status
        update_document_status(
            document_id, 
            summary_status="COMPLETED",
            status="SUMMARIZED",
            confidence_avg=result.confidence
        )
        
        job = create_job_record(
            document_id=document_id,
            operation_type=OperationType.SUMMARIZE,
            provider=result.provider,
            model=result.model
        )
        complete_job_record(job, result.confidence)
        
    except Exception as e:
        from app.api.documents import update_document_status
        update_document_status(document_id, summary_status="FAILED", status="ERROR")

async def process_single_tagging(document_id: str, provider_name: str, model: Optional[str],
                               taxonomy: Optional[List[str]], metadata: Optional[Dict[str, Any]]):
    """Process a single document tagging in background"""
    try:
        storage = StorageRef(storage_type="local", path_or_key=f"uploads/{document_id}.pdf")
        provider = get_provider(provider_name)
        
        result = await provider.tag(
            storage=storage,
            taxonomy=taxonomy,
            metadata={**(metadata or {}), "file_id": document_id}
        )
        
        # Extract first 2 tags for preview
        tags_preview = [tag.get("label", "") for tag in result.tags[:2]]
        
        from app.api.documents import update_document_status
        update_document_status(
            document_id, 
            tagging_status="COMPLETED",
            status="TAGGED",
            tags_preview=tags_preview,
            confidence_avg=sum(tag.get("confidence", 0) for tag in result.tags) / len(result.tags) if result.tags else None
        )
        
        job = create_job_record(
            document_id=document_id,
            operation_type=OperationType.TAG,
            provider=result.provider,
            model=result.model
        )
        complete_job_record(job, sum(tag.get("confidence", 0) for tag in result.tags) / len(result.tags) if result.tags else None)
        
    except Exception as e:
        from app.api.documents import update_document_status
        update_document_status(document_id, tagging_status="FAILED", status="ERROR")

@router.get("/qa-clear-all")
async def clear_all_documents_for_qa():
    """DANGER: Clear ALL documents for QA testing - works with whatever DB is connected"""
    try:
        # Get all documents first to see what we're dealing with
        all_docs, total = document_repo.list(page=1, page_size=1000)
        
        if total == 0:
            return {"message": "No documents found to clear", "cleared": 0}
        
        # Try to delete each document
        cleared_count = 0
        for doc in all_docs:
            try:
                # Try database delete first
                success = document_repo.delete(doc.document_id)
                if success:
                    cleared_count += 1
                else:
                    # Try mock delete
                    document_repo.delete_mock(doc.document_id)
                    cleared_count += 1
            except Exception as e:
                print(f"Failed to delete document {doc.document_id}: {e}")
                continue
        
        return {
            "message": f"Cleared {cleared_count} out of {total} documents", 
            "cleared": cleared_count,
            "total_found": total
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to clear documents: {str(e)}")