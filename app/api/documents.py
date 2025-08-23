from fastapi import APIRouter, UploadFile, File, HTTPException, Query
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from datetime import datetime
import uuid
import os
import shutil

from ..database.repositories import document_repo
from ..models.documents import Document, DocumentStatus, OperationStatus

router = APIRouter()

# Response models (keeping same API contract)
class DocumentInfo(BaseModel):
    document_id: str
    filename: str
    file_size: int
    upload_date: datetime
    status: str = Field(description="UPLOADED/EXTRACTING/EXTRACTED/SUMMARIZING/SUMMARIZED/TAGGING/TAGGED")
    extraction_status: Optional[str] = None
    summary_status: Optional[str] = None
    tagging_status: Optional[str] = None
    confidence_avg: Optional[float] = None
    extraction_confidence: Optional[float] = None
    summary_confidence: Optional[float] = None
    tagging_confidence: Optional[float] = None
    tags_preview: List[str] = Field(default=[], description="First 2 tags for list view")

class DocumentUploadResponse(BaseModel):
    document_id: str
    filename: str
    message: str
    upload_path: str

class DocumentListResponse(BaseModel):
    documents: List[DocumentInfo]
    total: int
    page: int
    page_size: int

# Database integration ready - falls back to mock if not connected

# Ensure upload directory exists
UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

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

@router.post("/upload", response_model=DocumentUploadResponse)
async def upload_document(file: UploadFile = File(...)):
    """Upload a document file (PDF, images, text)"""
    try:
        # Validate file type
        allowed_types = ["application/pdf", "image/jpeg", "image/png", "text/plain"]
        if file.content_type not in allowed_types:
            raise HTTPException(
                status_code=400, 
                detail=f"File type {file.content_type} not supported. Allowed: PDF, JPEG, PNG, TXT"
            )
        
        # Generate unique document ID
        document_id = str(uuid.uuid4())
        
        # Save file to local storage
        file_extension = os.path.splitext(file.filename)[1]
        safe_filename = f"{document_id}{file_extension}"
        file_path = os.path.join(UPLOAD_DIR, safe_filename)
        
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        # Get file size
        file_size = os.path.getsize(file_path)
        
        # Create document record using database layer
        document = Document(
            document_id=document_id,
            original_filename=file.filename,
            stored_filename=safe_filename,
            file_size=file_size,
            file_type=file.content_type,
            file_path=file_path,
            status=DocumentStatus.UPLOADED,
            extraction_status=OperationStatus.NOT_STARTED,
            summary_status=OperationStatus.NOT_STARTED,
            tagging_status=OperationStatus.NOT_STARTED
        )
        
        # Try database first, fallback to mock
        try:
            saved_document = document_repo.create(document)
        except:
            saved_document = document_repo.create_mock(document)
        
        return DocumentUploadResponse(
            document_id=saved_document.document_id,
            filename=saved_document.original_filename,
            message="File uploaded successfully",
            upload_path=saved_document.file_path
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")

@router.get("/", response_model=DocumentListResponse)
async def list_documents(
    status: Optional[str] = Query(None, description="Filter by status"),
    filename: Optional[str] = Query(None, description="Filter by filename"),
    confidence_gte: Optional[float] = Query(None, description="Filter by minimum confidence"),
    date_from: Optional[str] = Query(None, description="Filter by upload date (ISO format)"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100)
):
    """List documents with filtering and pagination"""
    try:
        # Parse date filter if provided
        parsed_date_from = None
        if date_from:
            try:
                parsed_date_from = datetime.fromisoformat(date_from.replace('Z', '+00:00'))
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid date format")
        
        # Use database layer (with automatic fallback to mock)
        import os
        from app.database.connection import db_manager
        
        # Write debug info to file
        debug_info = f"""===== GHOST DATA INVESTIGATION =====
SUPABASE_URL: {os.getenv('SUPABASE_URL', 'NOT SET')}
SUPABASE_ANON_KEY: {os.getenv('SUPABASE_ANON_KEY', 'NOT SET')[:10] + '...' if os.getenv('SUPABASE_ANON_KEY') else 'NOT SET'}
DB Manager connected: {db_manager.is_connected()}
DB Client type: {type(db_manager.get_client())}
Repo instance: {id(document_repo)}
Mock docs count: {len(document_repo._mock_documents)}
"""
        with open('debug_ghost_data.txt', 'w') as f:
            f.write(debug_info)
        
        try:
            documents, total = document_repo.list(
                status=status,
                filename=filename,
                confidence_gte=confidence_gte,
                date_from=parsed_date_from,
                page=page,
                page_size=page_size
            )
            print(f"[DEBUG] document_repo.list() returned {len(documents)} docs, total: {total}")
        except Exception as e:
            print(f"[DEBUG] document_repo.list() failed: {e}")
            documents, total = document_repo.list_mock(
                status=status,
                filename=filename,
                confidence_gte=confidence_gte,
                date_from=parsed_date_from,
                page=page,
                page_size=page_size
            )
            print(f"[DEBUG] document_repo.list_mock() returned {len(documents)} docs, total: {total}")
        
        # Convert to response format
        doc_infos = []
        for doc in documents:
            doc_info = DocumentInfo(
                document_id=doc.document_id,
                filename=doc.original_filename,
                file_size=doc.file_size,
                upload_date=doc.upload_date,
                status=doc.status,
                extraction_status=doc.extraction_status,
                summary_status=doc.summary_status,
                tagging_status=doc.tagging_status,
                confidence_avg=doc.confidence_avg,
                extraction_confidence=doc.extraction_confidence,
                summary_confidence=doc.summary_confidence,
                tagging_confidence=doc.tagging_confidence,
                tags_preview=doc.tags_preview
            )
            doc_infos.append(doc_info)
        
        return DocumentListResponse(
            documents=doc_infos,
            total=total,
            page=page,
            page_size=page_size
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list documents: {str(e)}")

@router.get("/{document_id}")
async def get_document(document_id: str):
    """Get specific document details"""
    # Try database first, fallback to mock - match upload pattern
    document = document_repo.get_by_id(document_id)
    if not document:
        document = document_repo.get_by_id_mock(document_id)
    
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # Convert to response format
    return DocumentInfo(
        document_id=document.document_id,
        filename=document.original_filename,
        file_size=document.file_size,
        upload_date=document.upload_date,
        status=document.status,
        extraction_status=document.extraction_status,
        summary_status=document.summary_status,
        tagging_status=document.tagging_status,
        confidence_avg=document.confidence_avg,
        extraction_confidence=document.extraction_confidence,
        summary_confidence=document.summary_confidence,
        tagging_confidence=document.tagging_confidence,
        tags_preview=document.tags_preview
    )

@router.delete("/{document_id}")
async def delete_document(document_id: str):
    """Delete a document"""
    # Check if document exists first
    try:
        document = document_repo.get_by_id(document_id)
        if not document:
            document = document_repo.get_by_id_mock(document_id)
    except:
        document = document_repo.get_by_id_mock(document_id)
        
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # Delete from database (with fallback to mock)
    try:
        success = document_repo.delete(document_id)
        if not success:
            success = document_repo.delete_mock(document_id)
    except:
        success = document_repo.delete_mock(document_id)
    
    if not success:
        raise HTTPException(status_code=500, detail="Failed to delete document")
    
    # Try to delete physical file from disk
    try:
        if hasattr(document, 'file_path'):
            if os.path.exists(document.file_path):
                os.remove(document.file_path)
        else:
            # Fallback: try to find file by document_id pattern
            file_pattern = os.path.join(UPLOAD_DIR, f"{document_id}.*")
            import glob
            for file_to_delete in glob.glob(file_pattern):
                os.remove(file_to_delete)
    except Exception as e:
        print(f"Warning: Could not delete physical file: {e}")
        # Don't fail the API call if file deletion fails
    
    return {"message": "Document deleted successfully"}

def update_document_status(document_id: str, **status_updates):
    """Helper function to update document status"""
    try:
        # Try database first, fallback to mock
        updated = document_repo.update(document_id, **status_updates)
        if not updated:
            updated = document_repo.update_mock(document_id, **status_updates)
        return updated
    except:
        return document_repo.update_mock(document_id, **status_updates)