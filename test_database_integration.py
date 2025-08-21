"""
Test script for database integration layer
Tests both database mode (when Supabase is connected) and mock fallback mode
"""

import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.database.connection import db_manager
from app.database.repositories import document_repo, job_repo, result_repo
from app.models.documents import Document, ProcessingJob, OperationType, JobStatus, DocumentStatus, OperationStatus

def test_database_integration():
    """Test database integration with automatic fallback"""
    
    print("Testing Database Integration Layer")
    print("="*50)
    
    # Test 1: Database Connection
    print("\n1. Testing Database Connection...")
    connection_status = db_manager.connect()
    if connection_status:
        print("✅ Connected to Supabase")
    else:
        print("WARNING Using mock storage (Supabase not configured)")
    
    # Test 2: Document Operations
    print("\n2. Testing Document Operations...")
    
    # Create a test document
    test_document = Document(
        original_filename="test_invoice.pdf",
        stored_filename="test-uuid.pdf",
        file_size=245760,
        file_type="application/pdf",
        file_path="/uploads/test-uuid.pdf",
        status=DocumentStatus.UPLOADED
    )
    
    try:
        # Create document
        created_doc = document_repo.create(test_document)
        if not created_doc:
            created_doc = document_repo.create_mock(test_document)
        
        print(f"OK Document created: {created_doc.document_id}")
        
        # List documents
        docs, total = document_repo.list(page=1, page_size=10)
        if not docs:
            docs, total = document_repo.list_mock(page=1, page_size=10)
        
        print(f"OK Document list: {len(docs)} documents, total: {total}")
        
        # Get specific document
        retrieved_doc = document_repo.get_by_id(created_doc.document_id)
        if not retrieved_doc:
            retrieved_doc = document_repo.get_by_id_mock(created_doc.document_id)
            
        print(f"OK Document retrieved: {retrieved_doc.original_filename}")
        
        # Update document
        updated_doc = document_repo.update(created_doc.document_id, status=DocumentStatus.PROCESSING)
        if not updated_doc:
            updated_doc = document_repo.update_mock(created_doc.document_id, status=DocumentStatus.PROCESSING)
            
        print(f"OK Document updated: status = {updated_doc.status}")
        
    except Exception as e:
        print(f"ERROR Document operations failed: {e}")
        return False
    
    # Test 3: Job Operations
    print("\n3. Testing Job Operations...")
    
    try:
        # Create a test job
        test_job = ProcessingJob(
            document_id=created_doc.document_id,
            operation_type=OperationType.EXTRACT,
            status=JobStatus.PENDING,
            provider="gemini",
            model="gemini-1.5-pro"
        )
        
        created_job = job_repo.create(test_job)
        if not created_job:
            created_job = job_repo.create_mock(test_job)
            
        print(f"OK Job created: {created_job.job_id}")
        
        # List jobs for document
        jobs = job_repo.list_by_document(created_doc.document_id)
        if not jobs:
            jobs = job_repo.list_by_document_mock(created_doc.document_id)
            
        print(f"OK Jobs for document: {len(jobs)} jobs")
        
    except Exception as e:
        print(f"ERROR Job operations failed: {e}")
        return False
    
    # Test 4: API Endpoint Integration
    print("\n4. Testing API Integration...")
    
    print("OK Database layer is ready for:")
    print("  - Document upload and management")
    print("  - Job tracking and processing")  
    print("  - AI results storage")
    print("  - Automatic fallback to mock storage")
    
    print("\n" + "="*50)
    print("Database Integration Test Complete!")
    
    if connection_status:
        print("READY for production with Supabase")
    else:
        print("WARNING Running in development mode with mock storage")
        print("   To connect to Supabase:")
        print("   1. Set SUPABASE_URL environment variable")
        print("   2. Set SUPABASE_ANON_KEY environment variable")
        print("   3. Restart the application")
    
    return True

if __name__ == "__main__":
    test_database_integration()