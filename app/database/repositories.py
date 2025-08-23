from typing import List, Optional, Dict, Any
from datetime import datetime
from .connection import get_db_client, requires_db
from ..models.documents import Document, ProcessingJob, ExtractionResult, SummarizationResult, TaggingResult
from ..models.chat import ChatSession, ChatMessage
from ..models.api_keys import ApiKey

# Module-level mock storage (only used when database is not connected)
# This will be completely ignored when Supabase is connected
_MOCK_STORAGE = {
    'documents': [],
    'jobs': [],
    'extractions': [],
    'summaries': [],
    'tags': [],
    'sessions': [],
    'messages': []
}

class DocumentRepository:
    """Repository for document CRUD operations"""
    
    def __init__(self):
        # Reference to mock storage (only used when DB not connected)
        self._mock_documents = _MOCK_STORAGE['documents']
    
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
        print(f"[REPO DEBUG] Storing document in mock: {document.document_id}")
        self._mock_documents.append(document)
        print(f"[REPO DEBUG] Mock storage now has {len(self._mock_documents)} documents")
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
    
    def get_by_id(self, document_id: str) -> Optional[Document]:
        """Get document by ID"""
        print(f"[REPO DEBUG] get_by_id called for: {document_id}")
        client = get_db_client()
        
        if not client:
            print(f"[REPO DEBUG] No DB client, returning None to fallback to mock")
            return None  # Will fallback to mock in calling code
        
        result = client.table("documents").select("*").eq("document_id", document_id).execute()
        
        if result.data:
            return Document(**result.data[0])
        return None
    
    def get_by_id_mock(self, document_id: str) -> Optional[Document]:
        """Fallback: Get document from mock storage"""
        print(f"[REPO DEBUG] Looking for document ID: {document_id}")
        print(f"[REPO DEBUG] Mock documents: {[d.document_id for d in self._mock_documents]}")
        result = next((d for d in self._mock_documents if d.document_id == document_id), None)
        print(f"[REPO DEBUG] Found: {result is not None}")
        return result
    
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
        # Reference to mock storage (only used when DB not connected)
        self._mock_jobs = _MOCK_STORAGE['jobs']
    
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
        # Reference to mock storage (only used when DB not connected)
        self._mock_extractions = _MOCK_STORAGE['extractions']
        self._mock_summaries = _MOCK_STORAGE['summaries']
        self._mock_tags = _MOCK_STORAGE['tags']
    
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
        print(f"[REPO DEBUG] Storing extraction result for document {result.document_id}")
        print(f"[REPO DEBUG] Current extractions count: {len(self._mock_extractions)}")
        self._mock_extractions.append(result)
        print(f"[REPO DEBUG] New extractions count: {len(self._mock_extractions)}")
        print(f"[REPO DEBUG] Stored result with {len(result.extracted_fields)} fields and confidence {result.average_confidence}")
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
    
    def get_latest_extraction(self, document_id: str) -> Optional[ExtractionResult]:
        """Get the latest extraction result for a document"""
        client = get_db_client()
        
        if not client:
            return self.get_latest_extraction_mock(document_id)
        
        result = client.table("extraction_results").select("*").eq("document_id", document_id).order("created_at", desc=True).limit(1).execute()
        
        if result.data:
            return ExtractionResult(**result.data[0])
        return None
    
    def get_latest_extraction_mock(self, document_id: str) -> Optional[ExtractionResult]:
        """Fallback: Get latest extraction from mock storage"""
        print(f"[REPO DEBUG] Looking for extraction results for document {document_id}")
        print(f"[REPO DEBUG] Total extractions in storage: {len(self._mock_extractions)}")
        extractions = [e for e in self._mock_extractions if e.document_id == document_id]
        print(f"[REPO DEBUG] Found {len(extractions)} extractions for document {document_id}")
        if extractions:
            extractions.sort(key=lambda x: x.created_at, reverse=True)
            latest = extractions[0]
            print(f"[REPO DEBUG] Returning latest extraction with {len(latest.extracted_fields)} fields")
            return latest
        print(f"[REPO DEBUG] No extractions found for document {document_id}")
        return None
    
    def get_latest_summarization(self, document_id: str) -> Optional[SummarizationResult]:
        """Get the latest summarization result for a document"""
        client = get_db_client()
        
        if not client:
            return self.get_latest_summarization_mock(document_id)
        
        result = client.table("summarization_results").select("*").eq("document_id", document_id).order("created_at", desc=True).limit(1).execute()
        
        if result.data:
            return SummarizationResult(**result.data[0])
        return None
    
    def get_latest_summarization_mock(self, document_id: str) -> Optional[SummarizationResult]:
        """Fallback: Get latest summarization from mock storage"""
        summaries = [s for s in self._mock_summaries if s.document_id == document_id]
        if summaries:
            summaries.sort(key=lambda x: x.created_at, reverse=True)
            return summaries[0]
        return None
    
    def get_latest_tagging(self, document_id: str) -> Optional[TaggingResult]:
        """Get the latest tagging result for a document"""
        client = get_db_client()
        
        if not client:
            return self.get_latest_tagging_mock(document_id)
        
        result = client.table("tagging_results").select("*").eq("document_id", document_id).order("created_at", desc=True).limit(1).execute()
        
        if result.data:
            return TaggingResult(**result.data[0])
        return None
    
    def get_latest_tagging_mock(self, document_id: str) -> Optional[TaggingResult]:
        """Fallback: Get latest tagging from mock storage"""
        tags = [t for t in self._mock_tags if t.document_id == document_id]
        if tags:
            tags.sort(key=lambda x: x.created_at, reverse=True)
            return tags[0]
        return None

class ChatRepository:
    """Repository for chat operations"""
    
    def __init__(self):
        pass
    
    def create_session(self, session: ChatSession) -> ChatSession:
        """Create a new chat session"""
        client = get_db_client()
        
        if not client:
            return self.create_session_mock(session)
        
        # Convert to dict for Supabase
        session_data = session.model_dump()
        result = client.table("chat_sessions").insert(session_data).execute()
        
        if result.data:
            return ChatSession(**result.data[0])
        else:
            raise Exception("Failed to create chat session")
    
    def create_session_mock(self, session: ChatSession) -> ChatSession:
        """Fallback: Create session in mock storage"""
        _MOCK_STORAGE['sessions'].append(session)
        return session
    
    def get_session_by_id(self, session_id: str) -> Optional[ChatSession]:
        """Get session by ID"""
        client = get_db_client()
        
        if not client:
            return self.get_session_by_id_mock(session_id)
        
        result = client.table("chat_sessions").select("*").eq("session_id", session_id).execute()
        
        if result.data:
            return ChatSession(**result.data[0])
        return None
    
    def get_session_by_id_mock(self, session_id: str) -> Optional[ChatSession]:
        """Fallback: Get session from mock storage"""
        return next((s for s in _MOCK_STORAGE['sessions'] if s.session_id == session_id), None)
    
    def list_sessions_by_document(self, document_id: str) -> List[ChatSession]:
        """Get all sessions for a document"""
        client = get_db_client()
        
        if not client:
            return self.list_sessions_by_document_mock(document_id)
        
        result = client.table("chat_sessions").select("*").eq("document_id", document_id).order("last_message_at", desc=True).execute()
        return [ChatSession(**session) for session in result.data]
    
    def list_sessions_by_document_mock(self, document_id: str) -> List[ChatSession]:
        """Fallback: Get sessions from mock storage"""
        sessions = [s for s in _MOCK_STORAGE['sessions'] if s.document_id == document_id]
        sessions.sort(key=lambda x: x.last_message_at, reverse=True)
        return sessions
    
    def create_message(self, message: ChatMessage) -> ChatMessage:
        """Create a new chat message"""
        client = get_db_client()
        
        if not client:
            return self.create_message_mock(message)
        
        # Convert to dict for Supabase
        message_data = message.model_dump()
        result = client.table("chat_messages").insert(message_data).execute()
        
        if result.data:
            return ChatMessage(**result.data[0])
        else:
            raise Exception("Failed to create chat message")
    
    def create_message_mock(self, message: ChatMessage) -> ChatMessage:
        """Fallback: Create message in mock storage"""
        _MOCK_STORAGE['messages'].append(message)
        return message
    
    def list_messages_by_session(self, session_id: str) -> List[ChatMessage]:
        """Get all messages for a session"""
        client = get_db_client()
        
        if not client:
            return self.list_messages_by_session_mock(session_id)
        
        result = client.table("chat_messages").select("*").eq("session_id", session_id).order("created_at", desc=False).execute()
        return [ChatMessage(**message) for message in result.data]
    
    def list_messages_by_session_mock(self, session_id: str) -> List[ChatMessage]:
        """Fallback: Get messages from mock storage"""
        messages = [m for m in _MOCK_STORAGE['messages'] if m.session_id == session_id]
        messages.sort(key=lambda x: x.created_at)
        return messages
    
    def update_session_activity(self, session_id: str) -> Optional[ChatSession]:
        """Update last_message_at for a session"""
        client = get_db_client()
        
        if not client:
            return self.update_session_activity_mock(session_id)
        
        updates = {
            "last_message_at": datetime.utcnow().isoformat(),
            "message_count": "message_count + 2"  # +2 for user + assistant message
        }
        
        result = client.table("chat_sessions").update(updates).eq("session_id", session_id).execute()
        
        if result.data:
            return ChatSession(**result.data[0])
        return None
    
    def update_session_activity_mock(self, session_id: str) -> Optional[ChatSession]:
        """Fallback: Update session in mock storage"""
        for session in _MOCK_STORAGE['sessions']:
            if session.session_id == session_id:
                session.last_message_at = datetime.utcnow()
                session.message_count += 2
                return session
        return None
    
    def delete_session(self, session_id: str) -> bool:
        """Delete a chat session and all its messages"""
        client = get_db_client()
        
        if not client:
            return self.delete_session_mock(session_id)
        
        # Delete messages first
        client.table("chat_messages").delete().eq("session_id", session_id).execute()
        
        # Then delete session
        result = client.table("chat_sessions").delete().eq("session_id", session_id).execute()
        return len(result.data) > 0
    
    def delete_session_mock(self, session_id: str) -> bool:
        """Fallback: Delete session from mock storage"""
        # Delete messages
        original_msg_len = len(_MOCK_STORAGE['messages'])
        _MOCK_STORAGE['messages'] = [m for m in _MOCK_STORAGE['messages'] if m.session_id != session_id]
        
        # Delete session
        original_session_len = len(_MOCK_STORAGE['sessions'])
        _MOCK_STORAGE['sessions'] = [s for s in _MOCK_STORAGE['sessions'] if s.session_id != session_id]
        return len(_MOCK_STORAGE['sessions']) < original_session_len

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