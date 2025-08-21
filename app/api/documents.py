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
        
        # Create document record
        document_info = DocumentInfo(
            document_id=document_id,
            filename=file.filename,
            file_size=file_size,
            upload_date=datetime.utcnow(),
            status="UPLOADED",
            extraction_status="NOT_STARTED",
            summary_status="NOT_STARTED",
            tagging_status="NOT_STARTED"
        )
        
        mock_documents.append(document_info)
        
        return DocumentUploadResponse(
            document_id=document_id,
            filename=file.filename,
            message="File uploaded successfully",
            upload_path=file_path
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
        # Filter documents
        filtered_docs = mock_documents.copy()
        
        if status:
            filtered_docs = [d for d in filtered_docs if d.status == status]
        
        if filename:
            filtered_docs = [d for d in filtered_docs if filename.lower() in d.filename.lower()]
        
        if confidence_gte is not None:
            filtered_docs = [d for d in filtered_docs if (d.confidence_avg or 0) >= confidence_gte]
        
        if date_from:
            try:
                from_date = datetime.fromisoformat(date_from.replace('Z', '+00:00'))
                filtered_docs = [d for d in filtered_docs if d.upload_date >= from_date]
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid date format")
        
        # Sort by upload_date desc
        filtered_docs.sort(key=lambda x: x.upload_date, reverse=True)
        
        # Pagination
        total = len(filtered_docs)
        start_idx = (page - 1) * page_size
        end_idx = start_idx + page_size
        paginated_docs = filtered_docs[start_idx:end_idx]
        
        return DocumentListResponse(
            documents=paginated_docs,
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
    document = next((d for d in mock_documents if d.document_id == document_id), None)
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    return document

@router.delete("/{document_id}")
async def delete_document(document_id: str):
    """Delete a document"""
    global mock_documents
    
    document = next((d for d in mock_documents if d.document_id == document_id), None)
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # Remove from mock storage
    mock_documents = [d for d in mock_documents if d.document_id != document_id]
    
    # Try to delete file from disk
    try:
        file_path = os.path.join(UPLOAD_DIR, f"{document_id}.*")
        import glob
        for file_to_delete in glob.glob(file_path):
            os.remove(file_to_delete)
    except:
        pass  # Ignore file deletion errors
    
    return {"message": "Document deleted successfully"}

def update_document_status(document_id: str, **status_updates):
    """Helper function to update document status"""
    for document in mock_documents:
        if document.document_id == document_id:
            for key, value in status_updates.items():
                if hasattr(document, key):
                    setattr(document, key, value)
            return document
    return None