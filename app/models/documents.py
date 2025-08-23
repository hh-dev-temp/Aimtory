from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from datetime import datetime
from enum import Enum
import uuid

# Enums for status tracking
class DocumentStatus(str, Enum):
    UPLOADED = "UPLOADED"
    PROCESSING = "PROCESSING" 
    COMPLETED = "COMPLETED"
    ERROR = "ERROR"

class ProcessingStage(str, Enum):
    NONE = "NONE"
    EXTRACTING = "EXTRACTING"
    SUMMARIZING = "SUMMARIZING"
    TAGGING = "TAGGING"

class OperationStatus(str, Enum):
    NOT_STARTED = "NOT_STARTED"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"

class JobStatus(str, Enum):
    PENDING = "PENDING"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"

class OperationType(str, Enum):
    EXTRACT = "EXTRACT"
    SUMMARIZE = "SUMMARIZE"
    TAG = "TAG"

# Main document model
class Document(BaseModel):
    document_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    original_filename: str
    stored_filename: str
    file_size: int
    file_type: str
    upload_date: datetime = Field(default_factory=datetime.utcnow)
    last_modified: datetime = Field(default_factory=datetime.utcnow)
    
    # Overall status
    status: DocumentStatus = DocumentStatus.UPLOADED
    processing_stage: ProcessingStage = ProcessingStage.NONE
    
    # Individual operation status
    extraction_status: OperationStatus = OperationStatus.NOT_STARTED
    summary_status: OperationStatus = OperationStatus.NOT_STARTED
    tagging_status: OperationStatus = OperationStatus.NOT_STARTED
    
    # Aggregate metrics
    confidence_avg: Optional[float] = None
    extraction_confidence: Optional[float] = None
    summary_confidence: Optional[float] = None 
    tagging_confidence: Optional[float] = None
    tags_preview: List[str] = Field(default_factory=list)
    total_operations_count: int = 0
    completed_operations_count: int = 0
    
    # Storage references
    file_path: str
    thumbnail_path: Optional[str] = None
    
    class Config:
        use_enum_values = True

# Processing job model
class ProcessingJob(BaseModel):
    job_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    document_id: str
    operation_type: OperationType
    status: JobStatus = JobStatus.PENDING
    
    # AI Provider details
    provider: str
    model: Optional[str] = None
    
    # Timing
    created_at: datetime = Field(default_factory=datetime.utcnow)
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    processing_duration: Optional[int] = None  # seconds
    
    # Configuration used
    extraction_schema_id: Optional[str] = None
    summary_length: Optional[str] = None  # S, M, L
    summary_style: Optional[str] = None
    custom_style_instruction: Optional[str] = None
    tagging_taxonomy: List[str] = Field(default_factory=list)
    
    # Results metadata
    confidence_avg: Optional[float] = None
    error_message: Optional[str] = None
    retry_count: int = 0
    
    class Config:
        use_enum_values = True

# Extraction results model
class ExtractionResult(BaseModel):
    result_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    job_id: str
    document_id: str
    extracted_fields: List[Dict[str, Any]]  # {key, value, confidence, data_type}
    field_count: int
    average_confidence: float
    schema_used: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    is_edited: bool = False
    edited_at: Optional[datetime] = None

# Summarization results model
class SummarizationResult(BaseModel):
    result_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    job_id: str
    document_id: str
    summary_text: str
    word_count: int
    confidence: float
    length_setting: str  # S, M, L
    style_setting: str
    custom_instruction: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    is_edited: bool = False
    edited_at: Optional[datetime] = None
    original_summary: Optional[str] = None  # backup of AI-generated version

# Tagging results model  
class TaggingResult(BaseModel):
    result_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    job_id: str
    document_id: str
    tags: List[Dict[str, Any]]  # {label, confidence, category, color}
    tag_count: int
    categories_used: List[str] = Field(default_factory=list)
    average_confidence: float
    taxonomy_used: List[str] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    is_edited: bool = False
    edited_at: Optional[datetime] = None