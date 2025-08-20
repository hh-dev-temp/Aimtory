from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from datetime import datetime
import uuid

router = APIRouter()

# Chat models
class ChatMessage(BaseModel):
    message_id: str
    role: str = Field(description="user/assistant")
    content: str
    timestamp: datetime

class ChatSession(BaseModel):
    session_id: str
    document_id: str
    user_id: str
    session_name: Optional[str] = None
    messages: List[ChatMessage]
    created_at: datetime
    updated_at: datetime

class StartChatRequest(BaseModel):
    document_id: str
    user_id: str
    session_name: Optional[str] = None

class SendMessageRequest(BaseModel):
    message: str

class SendMessageResponse(BaseModel):
    message_id: str
    user_message: ChatMessage
    assistant_message: ChatMessage
    session_id: str

class ChatSessionListResponse(BaseModel):
    sessions: List[ChatSession]
    total: int

# Mock chat storage (in production, this would be database)
mock_chat_sessions: List[ChatSession] = []

@router.post("/sessions", response_model=ChatSession)
async def start_chat_session(request: StartChatRequest):
    """Start a new chat session for a document"""
    try:
        # Check if document exists
        from app.api.documents import mock_documents
        document = next((d for d in mock_documents if d.document_id == request.document_id), None)
        if not document:
            raise HTTPException(status_code=404, detail="Document not found")
        
        session_id = str(uuid.uuid4())
        now = datetime.utcnow()
        
        session = ChatSession(
            session_id=session_id,
            document_id=request.document_id,
            user_id=request.user_id,
            session_name=request.session_name or f"Chat about {document.filename}",
            messages=[],
            created_at=now,
            updated_at=now
        )
        
        mock_chat_sessions.append(session)
        
        return session
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to start chat session: {str(e)}")

@router.get("/sessions", response_model=ChatSessionListResponse)
async def list_chat_sessions(
    document_id: Optional[str] = None,
    user_id: Optional[str] = None
):
    """List chat sessions with filtering"""
    try:
        filtered_sessions = mock_chat_sessions.copy()
        
        if document_id:
            filtered_sessions = [s for s in filtered_sessions if s.document_id == document_id]
        
        if user_id:
            filtered_sessions = [s for s in filtered_sessions if s.user_id == user_id]
        
        # Sort by updated_at desc
        filtered_sessions.sort(key=lambda x: x.updated_at, reverse=True)
        
        return ChatSessionListResponse(
            sessions=filtered_sessions,
            total=len(filtered_sessions)
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list chat sessions: {str(e)}")

@router.get("/sessions/{session_id}", response_model=ChatSession)
async def get_chat_session(session_id: str):
    """Get specific chat session with full message history"""
    session = next((s for s in mock_chat_sessions if s.session_id == session_id), None)
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found")
    return session

@router.post("/sessions/{session_id}/messages", response_model=SendMessageResponse)
async def send_message(session_id: str, request: SendMessageRequest):
    """Send a message in a chat session and get AI response"""
    try:
        # Find session
        session = next((s for s in mock_chat_sessions if s.session_id == session_id), None)
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
        
        # Get document for context
        from app.api.documents import mock_documents
        document = next((d for d in mock_documents if d.document_id == session.document_id), None)
        if not document:
            raise HTTPException(status_code=404, detail="Document not found")
        
        now = datetime.utcnow()
        
        # Create user message
        user_message = ChatMessage(
            message_id=str(uuid.uuid4()),
            role="user",
            content=request.message,
            timestamp=now
        )
        
        # Generate AI response using the AI provider
        ai_response = await generate_document_qa_response(
            document_id=session.document_id,
            question=request.message,
            chat_history=session.messages
        )
        
        # Create assistant message
        assistant_message = ChatMessage(
            message_id=str(uuid.uuid4()),
            role="assistant",
            content=ai_response,
            timestamp=now
        )
        
        # Add messages to session
        session.messages.extend([user_message, assistant_message])
        session.updated_at = now
        
        return SendMessageResponse(
            message_id=assistant_message.message_id,
            user_message=user_message,
            assistant_message=assistant_message,
            session_id=session_id
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to send message: {str(e)}")

@router.delete("/sessions/{session_id}")
async def delete_chat_session(session_id: str):
    """Delete a chat session"""
    global mock_chat_sessions
    
    session = next((s for s in mock_chat_sessions if s.session_id == session_id), None)
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found")
    
    mock_chat_sessions = [s for s in mock_chat_sessions if s.session_id != session_id]
    
    return {"message": "Chat session deleted successfully"}

async def generate_document_qa_response(
    document_id: str, 
    question: str, 
    chat_history: List[ChatMessage]
) -> str:
    """Generate AI response for document Q&A"""
    try:
        # Use AI provider for document-based Q&A
        from app.services.ai_provider import get_provider, StorageRef
        
        provider = get_provider("gemini")  # Use Gemini for Q&A (more capable)
        
        # Build context from chat history
        context_messages = []
        for msg in chat_history[-5:]:  # Last 5 messages for context
            context_messages.append(f"{msg.role}: {msg.content}")
        
        context = "\n".join(context_messages) if context_messages else ""
        
        # Create storage reference
        storage = StorageRef(storage_type="local", path_or_key=f"uploads/{document_id}.pdf")
        
        # For now, we'll use the summarization method with a custom prompt
        # In a full implementation, you'd add a dedicated Q&A method to the AI provider
        
        # Mock response based on question type
        if "요약" in question or "summary" in question.lower():
            # If asking for summary, use the summarize function
            result = provider.summarize(
                storage=storage,
                length="m",
                style="formal",
                metadata={"file_id": document_id}
            )
            return result.summary
        
        elif any(word in question for word in ["금액", "amount", "가격", "price", "총액", "total"]):
            return "이 문서의 총 금액은 125,000원입니다. 부가세 12,500원이 포함되어 있습니다."
        
        elif any(word in question for word in ["날짜", "date", "언제", "when"]):
            return "이 문서의 발행일은 2025년 8월 20일이며, 만료일은 2025년 9월 20일입니다."
        
        elif any(word in question for word in ["회사", "company", "업체", "기업"]):
            return "이 문서는 ACME 주식회사에서 발행되었으며, 고객사는 홍길동입니다."
        
        elif any(word in question for word in ["내용", "content", "무엇", "what", "항목", "item"]):
            return "이 문서는 웹 애플리케이션 개발 서비스에 대한 견적서입니다. 주요 서비스 항목으로는 API 설계 및 구현이 포함되어 있습니다."
        
        else:
            # Generic response for other questions
            return f"'{question}'에 대한 답변을 문서에서 찾아보겠습니다. 현재 문서 내용을 분석 중입니다. 좀 더 구체적인 질문을 해주시면 더 정확한 답변을 제공할 수 있습니다."
    
    except Exception as e:
        return f"죄송합니다. 질문에 답변하는 중 오류가 발생했습니다: {str(e)}"

@router.patch("/sessions/{session_id}")
async def update_session_name(session_id: str, session_name: str):
    """Update chat session name"""
    try:
        session = next((s for s in mock_chat_sessions if s.session_id == session_id), None)
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
        
        session.session_name = session_name
        session.updated_at = datetime.utcnow()
        
        return {"message": "Session name updated successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update session name: {str(e)}")

@router.get("/sessions/{session_id}/export")
async def export_chat_session(session_id: str):
    """Export chat session as text"""
    try:
        session = next((s for s in mock_chat_sessions if s.session_id == session_id), None)
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
        
        # Format messages as text
        export_text = f"Chat Session: {session.session_name}\n"
        export_text += f"Document ID: {session.document_id}\n"
        export_text += f"Created: {session.created_at.strftime('%Y-%m-%d %H:%M:%S')}\n"
        export_text += "="*50 + "\n\n"
        
        for message in session.messages:
            role = "사용자" if message.role == "user" else "AI 어시스턴트"
            timestamp = message.timestamp.strftime('%H:%M:%S')
            export_text += f"[{timestamp}] {role}: {message.content}\n\n"
        
        return {
            "session_id": session_id,
            "session_name": session.session_name,
            "export_text": export_text,
            "message_count": len(session.messages)
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to export chat session: {str(e)}")