from typing import List, Optional, Dict, Any
from datetime import datetime
from .connection import get_db_client, requires_db
from ..models.documents import Document, ProcessingJob, ExtractionResult, SummarizationResult, TaggingResult
from ..models.chat import ChatSession, ChatMessage
from ..models.api_keys import ApiKey

class DocumentRepository:
    """Repository for document CRUD operations"""
    
    def __init__(self):
        # Mock storage for when database is not connected
        self._mock_documents: List[Document] = []
    
    def create(self, document: Document) -> Document:
        """Create a new document"""
        client = get_db_client()
        
        if not client:
            return self.create_mock(document)
        
        # Convert to dict for Supabase
        doc_data = document.model_dump()
        
        # Insert into Supabase
        result = client.table("documents").insert(doc_data).execute()
        
        if result.data:
            return Document(**result.data[0])
        else:
            raise Exception("Failed to create document")
    
    def create_mock(self, document: Document) -> Document:
        """Fallback: Create document in mock storage"""
        self._mock_documents.append(document)
        return document
    
    def list(self, 
             status: Optional[str] = None,
             filename: Optional[str] = None, 
             confidence_gte: Optional[float] = None,
             date_from: Optional[datetime] = None,
             page: int = 1,
             page_size: int = 20) -> tuple[List[Document], int]:
        """List documents with filtering and pagination"""
        client = get_db_client()
        
        if not client:
            return self.list_mock(
                status=status,
                filename=filename,
                confidence_gte=confidence_gte,
                date_from=date_from,
                page=page,
                page_size=page_size
            )
        
        # Build query
        query = client.table("documents").select("*")
        
        # Apply filters
        if status:
            query = query.eq("status", status)
        if filename:
            query = query.ilike("original_filename", f"%{filename}%")
        if confidence_gte is not None:
            query = query.gte("confidence_avg", confidence_gte)
        if date_from:
            query = query.gte("upload_date", date_from.isoformat())
            
        # Apply pagination
        start = (page - 1) * page_size
        end = start + page_size - 1
        query = query.range(start, end)
        
        # Order by upload date desc
        query = query.order("upload_date", desc=True)
        
        result = query.execute()
        
        documents = [Document(**doc) for doc in result.data]
        total = len(result.data)  # TODO: Get actual count
        
        return documents, total
    
    def list_mock(self, **filters) -> tuple[List[Document], int]:
        """Fallback: List documents from mock storage"""
        filtered = self._mock_documents.copy()
        
        # Apply basic filtering (simplified)
        if filters.get("status"):
            filtered = [d for d in filtered if d.status == filters["status"]]
        if filters.get("filename"):
            filtered = [d for d in filtered if filters["filename"].lower() in d.original_filename.lower()]
            
        # Sort by upload date desc
        filtered.sort(key=lambda x: x.upload_date, reverse=True)
        
        # Basic pagination
        page = filters.get("page", 1)
        page_size = filters.get("page_size", 20)
        start_idx = (page - 1) * page_size
        end_idx = start_idx + page_size
        
        return filtered[start_idx:end_idx], len(filtered)
    
    @requires_db(fallback_result=None)
    def get_by_id(self, document_id: str) -> Optional[Document]:
        """Get document by ID"""
        client = get_db_client()
        
        result = client.table("documents").select("*").eq("document_id", document_id).execute()
        
        if result.data:
            return Document(**result.data[0])
        return None
    
    def get_by_id_mock(self, document_id: str) -> Optional[Document]:
        """Fallback: Get document from mock storage"""
        return next((d for d in self._mock_documents if d.document_id == document_id), None)
    
    @requires_db(fallback_result=None)
    def update(self, document_id: str, **updates) -> Optional[Document]:
        """Update document"""
        client = get_db_client()
        
        # Add last_modified timestamp
        updates["last_modified"] = datetime.utcnow().isoformat()
        
        result = client.table("documents").update(updates).eq("document_id", document_id).execute()
        
        if result.data:
            return Document(**result.data[0])
        return None
    
    def update_mock(self, document_id: str, **updates) -> Optional[Document]:
        """Fallback: Update document in mock storage"""
        for doc in self._mock_documents:
            if doc.document_id == document_id:
                for key, value in updates.items():
                    if hasattr(doc, key):
                        setattr(doc, key, value)
                doc.last_modified = datetime.utcnow()
                return doc
        return None
    
    @requires_db(fallback_result=False)
    def delete(self, document_id: str) -> bool:
        """Delete document"""
        client = get_db_client()
        
        result = client.table("documents").delete().eq("document_id", document_id).execute()
        return len(result.data) > 0
    
    def delete_mock(self, document_id: str) -> bool:
        """Fallback: Delete document from mock storage"""
        original_length = len(self._mock_documents)
        self._mock_documents = [d for d in self._mock_documents if d.document_id != document_id]
        return len(self._mock_documents) < original_length

class JobRepository:
    """Repository for processing job operations"""
    
    def __init__(self):
        self._mock_jobs: List[ProcessingJob] = []
    
    @requires_db(fallback_result=None)
    def create(self, job: ProcessingJob) -> ProcessingJob:
        """Create a new processing job"""
        client = get_db_client()
        
        job_data = job.model_dump()
        result = client.table("processing_jobs").insert(job_data).execute()
        
        if result.data:
            return ProcessingJob(**result.data[0])
        else:
            raise Exception("Failed to create job")
    
    def create_mock(self, job: ProcessingJob) -> ProcessingJob:
        """Fallback: Create job in mock storage"""
        self._mock_jobs.append(job)
        return job
    
    @requires_db(fallback_result=[])
    def list_by_document(self, document_id: str) -> List[ProcessingJob]:
        """Get all jobs for a document"""
        client = get_db_client()
        
        result = client.table("processing_jobs").select("*").eq("document_id", document_id).execute()
        return [ProcessingJob(**job) for job in result.data]
    
    def list_by_document_mock(self, document_id: str) -> List[ProcessingJob]:
        """Fallback: Get jobs from mock storage"""
        return [j for j in self._mock_jobs if j.document_id == document_id]

class ResultRepository:
    """Repository for AI results operations"""
    
    def __init__(self):
        self._mock_extractions: List[ExtractionResult] = []
        self._mock_summaries: List[SummarizationResult] = []
        self._mock_tags: List[TaggingResult] = []
    
    @requires_db(fallback_result=None)
    def create_extraction(self, result: ExtractionResult) -> ExtractionResult:
        """Create extraction result"""
        client = get_db_client()
        
        result_data = result.model_dump()
        response = client.table("extraction_results").insert(result_data).execute()
        
        if response.data:
            return ExtractionResult(**response.data[0])
        else:
            raise Exception("Failed to create extraction result")
    
    def create_extraction_mock(self, result: ExtractionResult) -> ExtractionResult:
        """Fallback: Create extraction result in mock storage"""
        self._mock_extractions.append(result)
        return result
    
    @requires_db(fallback_result=None)
    def create_summarization(self, result: SummarizationResult) -> SummarizationResult:
        """Create summarization result"""
        client = get_db_client()
        
        result_data = result.model_dump()
        response = client.table("summarization_results").insert(result_data).execute()
        
        if response.data:
            return SummarizationResult(**response.data[0])
        else:
            raise Exception("Failed to create summarization result")
    
    def create_summarization_mock(self, result: SummarizationResult) -> SummarizationResult:
        """Fallback: Create summarization result in mock storage"""
        self._mock_summaries.append(result)
        return result
    
    @requires_db(fallback_result=None)
    def create_tagging(self, result: TaggingResult) -> TaggingResult:
        """Create tagging result"""
        client = get_db_client()
        
        result_data = result.model_dump()
        response = client.table("tagging_results").insert(result_data).execute()
        
        if response.data:
            return TaggingResult(**response.data[0])
        else:
            raise Exception("Failed to create tagging result")
    
    def create_tagging_mock(self, result: TaggingResult) -> TaggingResult:
        """Fallback: Create tagging result in mock storage"""
        self._mock_tags.append(result)
        return result

class ChatRepository:
    """Repository for chat operations"""
    
    def __init__(self):
        self._mock_sessions: List[ChatSession] = []
        self._mock_messages: List[ChatMessage] = []

class ApiKeyRepository:
    """Repository for API key operations"""
    
    def __init__(self):
        self._mock_keys: List[ApiKey] = []

# Global repository instances
document_repo = DocumentRepository()
job_repo = JobRepository() 
result_repo = ResultRepository()
chat_repo = ChatRepository()
api_key_repo = ApiKeyRepository()