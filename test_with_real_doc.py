"""
Test chat with a document that actually exists
"""
import asyncio
from app.api.chat import StartChatRequest, start_chat_session
from app.database.repositories import document_repo
from app.models.documents import Document, DocumentStatus

# First create a document
def create_test_document():
    """Create a test document in mock storage"""
    doc = Document(
        document_id="test-doc-12345",
        original_filename="test.pdf",
        stored_filename="test-doc-12345.pdf",
        file_size=1000,
        file_type="application/pdf",
        file_path="/uploads/test-doc-12345.pdf",
        status=DocumentStatus.UPLOADED
    )
    return document_repo.create_mock(doc)

async def test_chat_with_existing_doc():
    """Test chat session creation with existing document"""
    # Create test document
    doc = create_test_document()
    print(f"Created test document: {doc.document_id}")
    
    # Create chat session
    request = StartChatRequest(
        document_id=doc.document_id,
        title="Test Chat Session"
    )
    
    try:
        result = await start_chat_session(request)
        print(f"SUCCESS: Chat session created: {result}")
        return result
    except Exception as e:
        print(f"ERROR: Chat session creation failed: {e}")
        import traceback
        traceback.print_exc()
        return None

if __name__ == "__main__":
    result = asyncio.run(test_chat_with_existing_doc())