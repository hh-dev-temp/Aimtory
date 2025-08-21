"""
Debug script for chat endpoints
"""
import sys
import traceback
from app.api.chat import StartChatRequest, start_chat_session

def test_request_model():
    """Test the request model directly"""
    print("=== Testing StartChatRequest model ===")
    
    # Test valid request
    try:
        request = StartChatRequest(
            document_id="test-doc-123",
            title="Test Chat"
        )
        print(f"OK Valid request created: {request}")
        print(f"   document_id: {request.document_id}")
        print(f"   title: {request.title}")
        
        # Test accessing non-existent user_id
        try:
            user_id = request.user_id
            print(f"ERROR: user_id should not exist but got: {user_id}")
        except AttributeError as e:
            print(f"OK Correctly throws AttributeError for user_id: {e}")
            
    except Exception as e:
        print(f"ERROR Failed to create valid request: {e}")
        traceback.print_exc()

def test_endpoint_function():
    """Test the endpoint function directly"""
    print("\n=== Testing start_chat_session function ===")
    
    try:
        request = StartChatRequest(
            document_id="9164b578-0be0-4cd5-b27d-5ef30fc03fcf",  # Use real doc ID
            title="Test Chat Session"
        )
        
        print(f"Created request: {request}")
        
        # Try to call the endpoint function directly
        import asyncio
        result = asyncio.run(start_chat_session(request))
        print(f"OK Endpoint call successful: {result}")
        
    except Exception as e:
        print(f"ERROR Endpoint call failed: {e}")
        traceback.print_exc()

if __name__ == "__main__":
    test_request_model()
    test_endpoint_function()