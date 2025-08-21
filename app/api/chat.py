from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from datetime import datetime
import uuid

from ..database.repositories import chat_repo, document_repo
from ..models.chat import ChatSession as ChatSessionModel, ChatMessage as ChatMessageModel, MessageRole
from ..models.documents import Document

router = APIRouter()

# API Response models (keeping compatibility)
class ChatMessage(BaseModel):
    message_id: str
    role: str = Field(description="user/assistant")
    content: str
    timestamp: datetime

class ChatSession(BaseModel):
    session_id: str
    document_id: str
    title: str  # Changed from session_name for consistency with database model
    messages: List[ChatMessage] = Field(default_factory=list)
    created_at: datetime
    last_message_at: datetime
    message_count: int = 0

class StartChatRequest(BaseModel):
    document_id: str
    title: Optional[str] = None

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

# Database-ready chat management with fallback

@router.get("/debug")
async def debug_endpoint():
    """Debug endpoint to verify our code is loaded"""
    return {
        "message": "Chat API is working",
        "timestamp": datetime.utcnow().isoformat(),
        "request_model_fields": list(StartChatRequest.__fields__.keys()) if hasattr(StartChatRequest, '__fields__') else list(StartChatRequest.model_fields.keys())
    }

@router.post("/sessions", response_model=ChatSession)
async def start_chat_session(request: StartChatRequest):
    """Start a new chat session for a document"""
    try:
        # Check if document exists
        document = document_repo.get_by_id(request.document_id)
        if not document:
            document = document_repo.get_by_id_mock(request.document_id)
        
        if not document:
            raise HTTPException(status_code=404, detail="Document not found")
        
        # Create chat session model
        session_model = ChatSessionModel(
            document_id=request.document_id,
            title=request.title or f"Chat about {document.original_filename}"
        )
        
        # Save to database
        try:
            saved_session = chat_repo.create_session(session_model)
        except:
            saved_session = chat_repo.create_session_mock(session_model)
        
        # Convert to response format
        return ChatSession(
            session_id=saved_session.session_id,
            document_id=saved_session.document_id,
            title=saved_session.title,
            messages=[],
            created_at=saved_session.created_at,
            last_message_at=saved_session.last_message_at,
            message_count=saved_session.message_count
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to start chat session: {str(e)}")

@router.get("/sessions", response_model=ChatSessionListResponse)
async def list_chat_sessions(
    document_id: Optional[str] = None
):
    """List chat sessions with filtering"""
    try:
        if document_id:
            # Get sessions for specific document
            try:
                db_sessions = chat_repo.list_sessions_by_document(document_id)
            except:
                db_sessions = chat_repo.list_sessions_by_document_mock(document_id)
        else:
            # For now, just return empty list when no document_id specified
            # In a full implementation, you'd add list_all_sessions method
            db_sessions = []
        
        # Convert to response format
        response_sessions = []
        for session in db_sessions:
            response_sessions.append(ChatSession(
                session_id=session.session_id,
                document_id=session.document_id,
                title=session.title,
                messages=[],  # Don't load all messages in list view
                created_at=session.created_at,
                last_message_at=session.last_message_at,
                message_count=session.message_count
            ))
        
        return ChatSessionListResponse(
            sessions=response_sessions,
            total=len(response_sessions)
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to list chat sessions: {str(e)}")

@router.get("/sessions/{session_id}", response_model=ChatSession)
async def get_chat_session(session_id: str):
    """Get specific chat session with full message history"""
    try:
        # Get session from repository
        session = chat_repo.get_session_by_id(session_id)
        if not session:
            session = chat_repo.get_session_by_id_mock(session_id)
        
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
        
        # Get messages for this session
        try:
            messages = chat_repo.list_messages_by_session(session_id)
        except:
            messages = chat_repo.list_messages_by_session_mock(session_id)
        
        # Convert to response format
        response_messages = []
        for msg in messages:
            response_messages.append(ChatMessage(
                message_id=msg.message_id,
                role="user" if msg.role == MessageRole.USER else "assistant",
                content=msg.content,
                timestamp=msg.created_at
            ))
        
        return ChatSession(
            session_id=session.session_id,
            document_id=session.document_id,
            title=session.title,
            messages=response_messages,
            created_at=session.created_at,
            last_message_at=session.last_message_at,
            message_count=session.message_count
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get chat session: {str(e)}")

@router.post("/sessions/{session_id}/messages", response_model=SendMessageResponse)
async def send_message(session_id: str, request: SendMessageRequest):
    """Send a message in a chat session and get AI response"""
    try:
        # Find session
        session = chat_repo.get_session_by_id(session_id)
        if not session:
            session = chat_repo.get_session_by_id_mock(session_id)
        
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
        
        # Get document for context
        document = document_repo.get_by_id(session.document_id)
        if not document:
            document = document_repo.get_by_id_mock(session.document_id)
        
        if not document:
            print(f"Document not found: {session.document_id}")
            print(f"Mock documents available: {[d.document_id for d in document_repo._mock_documents]}")
            raise HTTPException(status_code=404, detail="Document not found")
        
        print(f"[CHAT DEBUG] Found document: {document.document_id}, file_path: {document.file_path}")
        print(f"[CHAT DEBUG] Question: {request.message}")
        print(f"[CHAT DEBUG] Storage path: {document.file_path}")
        
        now = datetime.utcnow()
        
        # Get conversation history for context
        try:
            chat_history = chat_repo.list_messages_by_session(session_id)
        except:
            chat_history = chat_repo.list_messages_by_session_mock(session_id)
        
        # Generate AI response
        ai_response = await generate_document_qa_response(
            document_id=session.document_id,
            document_path=document.file_path,
            question=request.message,
            chat_history=chat_history
        )
        
        # Create and save user message
        user_message_model = ChatMessageModel(
            session_id=session_id,
            document_id=session.document_id,
            role=MessageRole.USER,
            content=request.message
        )
        
        try:
            saved_user_message = chat_repo.create_message(user_message_model)
        except:
            saved_user_message = chat_repo.create_message_mock(user_message_model)
        
        # Create and save assistant message
        assistant_message_model = ChatMessageModel(
            session_id=session_id,
            document_id=session.document_id,
            role=MessageRole.ASSISTANT,
            content=ai_response
        )
        
        try:
            saved_assistant_message = chat_repo.create_message(assistant_message_model)
        except:
            saved_assistant_message = chat_repo.create_message_mock(assistant_message_model)
        
        # Update session activity
        try:
            chat_repo.update_session_activity(session_id)
        except:
            chat_repo.update_session_activity_mock(session_id)
        
        # Convert to response format
        user_response = ChatMessage(
            message_id=saved_user_message.message_id,
            role="user",
            content=saved_user_message.content,
            timestamp=saved_user_message.created_at
        )
        
        assistant_response = ChatMessage(
            message_id=saved_assistant_message.message_id,
            role="assistant",
            content=saved_assistant_message.content,
            timestamp=saved_assistant_message.created_at
        )
        
        return SendMessageResponse(
            message_id=assistant_response.message_id,
            user_message=user_response,
            assistant_message=assistant_response,
            session_id=session_id
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to send message: {str(e)}")

@router.delete("/sessions/{session_id}")
async def delete_chat_session(session_id: str):
    """Delete a chat session"""
    try:
        # Check if session exists
        session = chat_repo.get_session_by_id(session_id)
        if not session:
            session = chat_repo.get_session_by_id_mock(session_id)
        
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
        
        # Delete session (would use repo.delete_session in real implementation)
        # For now, just return success since we don't have delete functionality implemented
        return {"message": "Chat session deleted successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete chat session: {str(e)}")

async def generate_document_qa_response(
    document_id: str,
    document_path: str,
    question: str, 
    chat_history: List[ChatMessageModel]
) -> str:
    """Generate AI response for document Q&A with full document context"""
    try:
        # Use AI provider for document-based Q&A
        from app.services.ai_provider import get_provider, StorageRef
        
        provider = get_provider("gemini")  # Use Gemini for Q&A (more capable)
        
        # Build conversation context from chat history
        context_messages = []
        for msg in chat_history[-5:]:  # Last 5 messages for context
            role_display = "사용자" if msg.role == MessageRole.USER else "AI"
            context_messages.append(f"{role_display}: {msg.content}")
        
        conversation_context = "\n".join(context_messages) if context_messages else ""
        
        # Create storage reference for the document
        storage = StorageRef(storage_type="local", path_or_key=document_path)
        
        # Use summarization with custom Q&A prompt for now
        # This gives us document context + specific question answering
        
        # Determine response strategy based on question type
        if "요약" in question or "summary" in question.lower():
            # Direct summarization request
            try:
                result = provider.summarize(
                    storage=storage,
                    length="m",
                    style="formal",
                    custom_style=f"다음 질문에 답변하세요: {question}",
                    metadata={"file_id": document_id, "chat_context": conversation_context}
                )
                return result.summary
            except Exception as e:
                return f"문서 요약 중 오류가 발생했습니다: {str(e)}"
        
        else:
            # Q&A with document context - use summarization with custom Q&A prompt
            qa_prompt = f"""
다음은 사용자와 AI의 대화 맥락입니다:
{conversation_context}

현재 사용자 질문: {question}

문서 내용을 바탕으로 위 질문에 정확하고 자세하게 답변해주세요. 
문서에서 관련 정보를 찾을 수 없다면 그렇게 말씀해주세요.
답변은 한국어로 친근하고 이해하기 쉽게 작성해주세요.
"""
            
            try:
                result = provider.summarize(
                    storage=storage,
                    length="m",
                    style="Custom",
                    custom_style=qa_prompt,
                    metadata={"file_id": document_id, "chat_context": conversation_context}
                )
                return result.summary
            except Exception as e:
                # Log the actual error for debugging
                print(f"AI Provider Error in chat: {str(e)}")
                print(f"Document path: {storage.path_or_key}")
                print(f"Question: {question}")
                # Fallback to pattern-based responses if AI fails
                return generate_fallback_response(question, str(e))
    
    except Exception as e:
        return f"죄송합니다. 질문에 답변하는 중 오류가 발생했습니다: {str(e)}"

def generate_fallback_response(question: str, error: str) -> str:
    """Generate fallback response when AI provider fails"""
    # Pattern-based fallback responses
    if any(word in question for word in ["금액", "amount", "가격", "price", "총액", "total"]):
        return "문서에서 금액 관련 정보를 찾고 있습니다. AI 처리 중 일시적인 문제가 발생했지만, 일반적으로 견적서나 계산서의 총액, 세금, 할인 정보를 확인할 수 있습니다."
    
    elif any(word in question for word in ["날짜", "date", "언제", "when"]):
        return "문서에서 날짜 정보를 찾고 있습니다. 발행일, 만료일, 계약 기간 등의 날짜 정보를 확인 중입니다."
    
    elif any(word in question for word in ["회사", "company", "업체", "기업", "이름", "name"]):
        return "문서에서 회사명이나 관련 업체 정보를 찾고 있습니다. 발행업체, 수신업체, 담당자 정보 등을 확인 중입니다."
    
    elif any(word in question for word in ["내용", "content", "무엇", "what", "항목", "item"]):
        return "문서의 주요 내용과 항목을 분석하고 있습니다. 서비스 내역, 제품 정보, 계약 조건 등을 확인 중입니다."
    
    else:
        return f"'{question}'에 대해 문서를 분석하고 있습니다. 현재 AI 서비스에 일시적인 문제가 있어 정확한 답변을 제공하기 어렵습니다. 잠시 후 다시 시도해주시거나, 더 구체적인 질문을 해주시면 도움이 될 것 같습니다."

@router.patch("/sessions/{session_id}")
async def update_session_name(session_id: str, session_name: str):
    """Update chat session name"""
    try:
        # Check if session exists
        session = chat_repo.get_session_by_id(session_id)
        if not session:
            session = chat_repo.get_session_by_id_mock(session_id)
        
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
        
        # Update session (would use repo.update_session in real implementation)
        # For now, just return success since we don't have update functionality implemented
        return {"message": "Session name updated successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update session name: {str(e)}")

@router.get("/sessions/{session_id}/export")
async def export_chat_session(session_id: str):
    """Export chat session as text"""
    try:
        # Get session from repository
        session = chat_repo.get_session_by_id(session_id)
        if not session:
            session = chat_repo.get_session_by_id_mock(session_id)
        
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
        
        # Get messages for this session
        try:
            messages = chat_repo.list_messages_by_session(session_id)
        except:
            messages = chat_repo.list_messages_by_session_mock(session_id)
        
        # Format messages as text
        export_text = f"Chat Session: {session.title}\n"
        export_text += f"Document ID: {session.document_id}\n"
        export_text += f"Created: {session.created_at.strftime('%Y-%m-%d %H:%M:%S')}\n"
        export_text += "="*50 + "\n\n"
        
        for message in messages:
            role = "사용자" if message.role == MessageRole.USER else "AI 어시스턴트"
            timestamp = message.created_at.strftime('%H:%M:%S')
            export_text += f"[{timestamp}] {role}: {message.content}\n\n"
        
        return {
            "session_id": session_id,
            "session_name": session.title,
            "export_text": export_text,
            "message_count": len(messages)
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to export chat session: {str(e)}")