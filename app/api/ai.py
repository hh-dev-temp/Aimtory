from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from datetime import datetime
import uuid
import asyncio

from app.services.ai_provider import (
    get_provider,
    StorageRef, 
    PageRange,
    ExtractionResult,
    SummarizationResult,
    TaggingResult
)
from ..database.repositories import job_repo, result_repo
from ..models.documents import ProcessingJob, OperationType, JobStatus
from ..models.documents import ExtractionResult as ExtractionResultModel
from ..models.documents import SummarizationResult as SummarizationResultModel
from ..models.documents import TaggingResult as TaggingResultModel

router = APIRouter()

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
    style: str = Field(default="formal", description="Summary style: formal/Academic/Youtube/Custom")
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
    try:
        return job_repo.create(job)
    except:
        return job_repo.create_mock(job)

def complete_job_record(job: ProcessingJob, confidence: Optional[float] = None, 
                       error_message: Optional[str] = None) -> ProcessingJob:
    """Mark job as completed or failed"""
    job.completed_at = datetime.utcnow()
    job.processing_duration = int((job.completed_at - job.started_at).total_seconds()) if job.started_at else None
    job.status = JobStatus.FAILED if error_message else JobStatus.COMPLETED
    job.confidence_avg = confidence
    job.error_message = error_message
    
    # Update in storage (database or mock)
    # Note: For now, we create new records. In production, we'd update existing ones.
    return job

@router.post("/extract", response_model=ExtractResponse)
async def extract_document(request: ExtractRequest):
    """Extract structured data from document"""
    try:
        # Get AI provider
        provider = get_provider(request.provider)
        
        # Load schema keys if schema_id provided
        schema_keys = None
        if request.schema_id:
            from app.api.schemas import mock_schemas
            schema = next((s for s in mock_schemas if s.schema_id == request.schema_id), None)
            if schema and schema.is_active:
                schema_keys = [field.field_name for field in schema.fields]
        
        # Perform extraction
        result = provider.extract(
            storage=request.storage,
            page_range=request.page_range,
            schema=schema_keys,
            metadata=request.metadata
        )
        
        # Create job record
        confidence_avg = sum(f.confidence or 0 for f in result.fields) / len(result.fields) if result.fields else None
        job = create_job_record(
            document_id=request.file_id,
            operation_type=OperationType.EXTRACT,
            provider=result.provider,
            model=result.model,
            extraction_schema_id=request.schema_id
        )
        job = complete_job_record(job, confidence_avg)
        
        # Store extraction results
        extraction_result = ExtractionResultModel(
            job_id=job.job_id,
            document_id=request.file_id,
            extracted_fields=result.fields,
            field_count=len(result.fields),
            average_confidence=confidence_avg or 0,
            schema_used=request.schema_id
        )
        
        try:
            result_repo.create_extraction(extraction_result)
        except:
            result_repo.create_extraction_mock(extraction_result)
        
        # TODO: Save to MinIO jsonapi bucket
        # await save_json_to_minio(bucket="jsonapi", key=make_json_key(request), payload=result.model_dump())
        
        return ExtractResponse(
            extraction_id=job.job_id,
            status="EXTRACTED",
            result=result
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Extraction failed: {str(e)}")

@router.post("/summarize", response_model=SummarizeResponse)
async def summarize_document(request: SummarizeRequest):
    """Generate document summary"""
    try:
        provider = get_provider(request.provider)
        
        result = provider.summarize(
            storage=request.storage,
            length=request.length,
            style=request.style,
            custom_style=request.custom_style,
            metadata=request.metadata
        )
        
        filename = request.metadata.get("original_filename") if request.metadata else None
        job = create_mock_job(
            file_id=request.file_id,
            action="summarize",
            provider=result.provider,
            model=result.model,
            filename=filename,
            confidence=result.confidence
        )
        
        return SummarizeResponse(
            summary_id=job.job_id,
            status="COMPLETED",
            result=result
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Summarization failed: {str(e)}")

@router.post("/tag", response_model=TagResponse)
async def tag_document(request: TagRequest):
    """Generate document tags"""
    try:
        provider = get_provider(request.provider)
        
        result = provider.tag(
            storage=request.storage,
            taxonomy=request.taxonomy,
            metadata=request.metadata
        )
        
        filename = request.metadata.get("original_filename") if request.metadata else None
        confidence_avg = sum(tag.get("confidence", 0) for tag in result.tags) / len(result.tags) if result.tags else None
        job = create_mock_job(
            file_id=request.file_id,
            action="tag",
            provider=result.provider,
            model=result.model,
            filename=filename,
            confidence=confidence_avg
        )
        
        return TagResponse(
            tag_id=job.job_id,
            status="COMPLETED",
            result=result
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Tagging failed: {str(e)}")

@router.get("/jobs", response_model=JobsResponse)
async def list_jobs(
    status: Optional[str] = None,
    filename: Optional[str] = None,
    confidence_gte: Optional[float] = None,
    date_from: Optional[str] = None,
    page: int = 1,
    page_size: int = 20
):
    """List processing jobs with filters"""
    try:
        # Filter jobs
        filtered_jobs = mock_jobs.copy()
        
        if status:
            filtered_jobs = [j for j in filtered_jobs if j.status == status]
        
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
        
        result = provider.extract(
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
        create_mock_job(
            file_id=document_id,
            action="extract",
            provider=result.provider,
            model=result.model,
            filename=f"document_{document_id}.pdf"
        )
        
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
        
        result = provider.summarize(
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
        
        create_mock_job(
            file_id=document_id,
            action="summarize",
            provider=result.provider,
            model=result.model,
            filename=f"document_{document_id}.pdf"
        )
        
    except Exception as e:
        from app.api.documents import update_document_status
        update_document_status(document_id, summary_status="FAILED", status="ERROR")

async def process_single_tagging(document_id: str, provider_name: str, model: Optional[str],
                               taxonomy: Optional[List[str]], metadata: Optional[Dict[str, Any]]):
    """Process a single document tagging in background"""
    try:
        storage = StorageRef(storage_type="local", path_or_key=f"uploads/{document_id}.pdf")
        provider = get_provider(provider_name)
        
        result = provider.tag(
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
        
        create_mock_job(
            file_id=document_id,
            action="tag",
            provider=result.provider,
            model=result.model,
            filename=f"document_{document_id}.pdf"
        )
        
    except Exception as e:
        from app.api.documents import update_document_status
        update_document_status(document_id, tagging_status="FAILED", status="ERROR")