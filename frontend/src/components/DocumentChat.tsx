import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { MessageCircle, Send, Loader2, User, Bot, Clock } from 'lucide-react'
import { getChatSessions, createChatSession, getChatSession, sendChatMessage } from '@/services/api'
import type { DocumentInfo, ChatMessage, ChatSession } from '@/services/api'

interface DocumentChatProps {
  document: DocumentInfo
  className?: string
}

export function DocumentChat({ document, className }: DocumentChatProps) {
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [currentSession, setCurrentSession] = useState<ChatSession | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [loadingSessions, setLoadingSessions] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom when new messages arrive
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // Load chat sessions for this document
  useEffect(() => {
    loadChatSessions()
  }, [document.document_id])

  const loadChatSessions = async () => {
    try {
      setLoadingSessions(true)
      const response = await getChatSessions(document.document_id)
      setSessions(response.sessions)
    } catch (error) {
      console.error('Failed to load chat sessions:', error)
      setSessions([])
    } finally {
      setLoadingSessions(false)
    }
  }

  const createNewSession = async () => {
    try {
      const createdSession = await createChatSession(document.document_id)
      setSessions([createdSession, ...sessions])
      setCurrentSession(createdSession)
      setMessages([])
    } catch (error) {
      console.error('Failed to create chat session:', error)
    }
  }

  const selectSession = async (session: ChatSession) => {
    try {
      setCurrentSession(session)
      setIsLoading(true)
      
      const sessionData = await getChatSession(session.session_id)
      setMessages(sessionData.messages || [])
    } catch (error) {
      console.error('Failed to load messages:', error)
      setMessages([])
    } finally {
      setIsLoading(false)
    }
  }

  const sendMessage = async () => {
    if (!newMessage.trim() || !currentSession || isLoading) return

    const messageToSend = newMessage.trim()
    setNewMessage('')
    setIsLoading(true)

    // 1. Immediately show user message in UI
    const userMessage = {
      message_id: `temp-${Date.now()}`,
      role: 'user',
      content: messageToSend,
      timestamp: new Date().toISOString()
    }
    setMessages(prev => [...prev, userMessage])

    try {
      // 2. Call API to get AI response
      const response = await sendChatMessage(currentSession.session_id, messageToSend)
      
      // 3. Replace temp user message with real ones from API
      setMessages(prev => {
        // Remove the temporary user message and add both real messages
        const withoutTemp = prev.filter(msg => msg.message_id !== userMessage.message_id)
        return [...withoutTemp, response.user_message, response.assistant_message]
      })
      
      // Refresh sessions list to show updated message count
      loadChatSessions()

    } catch (error) {
      console.error('Failed to send message:', error)
      // Remove the temporary user message on error and restore input
      setMessages(prev => prev.filter(msg => msg.message_id !== userMessage.message_id))
      setNewMessage(messageToSend)
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  return (
    <Card className={`h-full flex flex-col ${className}`}>
      <CardHeader className="flex-shrink-0">
        <CardTitle className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-blue-500" />
          문서 Q&A
        </CardTitle>
        <div className="text-sm text-gray-600">
          {document.filename}에 대해 질문하세요
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col min-h-0 space-y-4">
        {/* Session List - Only show when there are sessions */}
        {!loadingSessions && sessions.length > 0 && (
          <>
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">채팅 세션</div>
              <Button size="sm" onClick={createNewSession}>
                새 대화
              </Button>
            </div>
            <div className="space-y-2 max-h-32 overflow-y-auto">
              {sessions.map((session) => (
                <div
                  key={session.session_id}
                  onClick={() => selectSession(session)}
                  className={`p-2 rounded border cursor-pointer hover:bg-gray-50 ${
                    currentSession?.session_id === session.session_id ? 'bg-blue-50 border-blue-200' : ''
                  }`}
                >
                  <div className="font-medium text-sm">{session.title}</div>
                  <div className="text-xs text-gray-500 flex items-center gap-2">
                    <Clock className="h-3 w-3" />
                    {formatTime(session.last_message_at)}
                    <span>• {session.message_count}개 메시지</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Loading state */}
        {loadingSessions && (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="ml-2 text-sm">세션 로딩 중...</span>
          </div>
        )}

        {/* Chat Messages */}
        {currentSession ? (
          <>
            <div className="flex-1 overflow-y-auto space-y-3 min-h-0">
              {messages.map((message) => (
                <div
                  key={message.message_id}
                  className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {/* Assistant messages: Avatar on LEFT, message on RIGHT */}
                  {message.role === 'assistant' && (
                    <>
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                        <Bot className="h-4 w-4 text-blue-600" />
                      </div>
                      <div className="max-w-[80%]">
                        <div className="rounded-lg px-3 py-2 bg-gray-100 text-gray-900">
                          <div className="text-sm whitespace-pre-wrap">{message.content}</div>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                          <span>{formatTime(message.timestamp)}</span>
                          {message.confidence && (
                            <Badge variant="outline" className="text-xs">
                              신뢰도 {(message.confidence * 100).toFixed(0)}%
                            </Badge>
                          )}
                          {message.provider && (
                            <Badge variant="outline" className="text-xs">
                              {message.provider}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </>
                  )}

                  {/* User messages: Message on LEFT, Avatar on RIGHT */}
                  {message.role === 'user' && (
                    <>
                      <div className="max-w-[80%]">
                        <div className="rounded-lg px-3 py-2 bg-blue-600 text-white">
                          <div className="text-sm whitespace-pre-wrap">{message.content}</div>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-xs text-gray-500 justify-end">
                          <span>{formatTime(message.timestamp)}</span>
                        </div>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                        <User className="h-4 w-4 text-gray-600" />
                      </div>
                    </>
                  )}
                </div>
              ))}
              
              {isLoading && (
                <div className="flex gap-3 justify-start">
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                    <Bot className="h-4 w-4 text-blue-600" />
                  </div>
                  <div className="bg-gray-100 rounded-lg px-3 py-2">
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span className="text-sm text-gray-600">답변 생성 중...</span>
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input */}
            <div className="flex gap-2 pt-2 border-t">
              <Input
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="문서에 대해 궁금한 점을 물어보세요..."
                disabled={isLoading}
                className="flex-1"
              />
              <Button 
                onClick={sendMessage}
                disabled={!newMessage.trim() || isLoading}
                size="sm"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
          </>
        ) : sessions.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-center text-gray-500">
            <div>
              <MessageCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="mb-4">문서에 대해 궁금한 점을 물어보세요</p>
              <Button onClick={createNewSession} className="bg-blue-500 hover:bg-blue-600">
                <MessageCircle className="h-4 w-4 mr-2" />
                새 대화 시작하기
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-center text-gray-500">
            <div>
              <MessageCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>기존 세션을 선택하거나 새 대화를 시작하세요</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}