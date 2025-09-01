import axios from 'axios'

const API_BASE_URL = 'http://localhost:8001'

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // 60 seconds for AI processing
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Accept': 'application/json; charset=utf-8'
  }
})

// Types
export interface StorageRef {
  storage_type: string
  path_or_key: string
  bucket?: string
}

export interface ExtractRequest {
  file_id: string
  storage: StorageRef
  provider: string
  model?: string
  schema_id?: string
  metadata?: Record<string, any>
}

export interface SummarizeRequest {
  file_id: string
  storage: StorageRef
  provider: string
  model?: string
  length: string
  style: string
  custom_style?: string
  metadata?: Record<string, any>
}

export interface TagRequest {
  file_id: string
  storage: StorageRef
  provider: string
  model?: string
  taxonomy?: string[]
  metadata?: Record<string, any>
}

// API functions
export const uploadDocument = async (file: File) => {
  const formData = new FormData()
  formData.append('file', file)
  
  const response = await api.post('/api/documents/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })
  
  return response.data
}

export const extractDocument = async (request: ExtractRequest) => {
  const response = await api.post('/api/ai/extract', request)
  return response.data
}

export const summarizeDocument = async (request: SummarizeRequest) => {
  const response = await api.post('/api/ai/summarize', request)
  return response.data
}

export const tagDocument = async (request: TagRequest) => {
  const response = await api.post('/api/ai/tag', request)
  return response.data
}

export const getJobs = async (params?: {
  status?: string
  filename?: string
  confidence_gte?: number
  date_from?: string
  page?: number
  page_size?: number
}) => {
  const response = await api.get('/api/ai/jobs', { params })
  return response.data
}

export const checkHealth = async () => {
  const response = await api.get('/healthz')
  return response.data
}

// Document management API functions
export interface DocumentInfo {
  document_id: string
  filename: string
  file_size: number
  upload_date: string
  status: string
  extraction_status?: string
  summary_status?: string
  tagging_status?: string
  confidence_avg?: number
  extraction_confidence?: number
  summary_confidence?: number
  tagging_confidence?: number
  tags_preview?: string[]
}

export interface DocumentListResponse {
  documents: DocumentInfo[]
  total: number
  page: number
  page_size: number
}

export const getDocuments = async (params?: {
  status?: string
  filename?: string
  confidence_gte?: number
  date_from?: string
  page?: number
  page_size?: number
}): Promise<DocumentListResponse> => {
  const response = await api.get('/api/documents/', { params })
  return response.data
}

export const getDocument = async (documentId: string): Promise<DocumentInfo> => {
  const response = await api.get(`/api/documents/${documentId}`)
  return response.data
}

export const deleteDocument = async (documentId: string) => {
  const response = await api.delete(`/api/documents/${documentId}`)
  return response.data
}

// Chat API functions
export interface ChatMessage {
  message_id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  confidence?: number
  provider?: string
}

export interface ChatSession {
  session_id: string
  document_id: string
  title: string
  created_at: string
  last_message_at: string
  message_count: number
}

export interface ChatSessionListResponse {
  sessions: ChatSession[]
  total: number
}

export interface SendMessageResponse {
  message_id: string
  user_message: ChatMessage
  assistant_message: ChatMessage
  session_id: string
}

export const getChatSessions = async (documentId?: string): Promise<ChatSessionListResponse> => {
  const params = documentId ? { document_id: documentId } : {}
  const response = await api.get('/api/chat/sessions', { params })
  return response.data
}

export const createChatSession = async (documentId: string): Promise<ChatSession> => {
  const response = await api.post('/api/chat/sessions', { 
    document_id: documentId,
    user_id: 'anonymous_user'  // Temporary fix for missing user_id requirement
  })
  return response.data
}

export const getChatSession = async (sessionId: string): Promise<ChatSession> => {
  const response = await api.get(`/api/chat/sessions/${sessionId}`)
  return response.data
}

export const sendChatMessage = async (sessionId: string, message: string): Promise<SendMessageResponse> => {
  const response = await api.post(`/api/chat/sessions/${sessionId}/messages`, { 
    message: message 
  })
  return response.data
}

export const deleteChatSession = async (sessionId: string) => {
  const response = await api.delete(`/api/chat/sessions/${sessionId}`)
  return response.data
}

// Jobs API - for processing history and state management
export interface ProcessingJob {
  job_id: string
  document_id: string
  operation_type: 'extract' | 'summarize' | 'tag'
  status: 'pending' | 'in_progress' | 'completed' | 'failed'
  provider: string
  model?: string
  confidence_avg?: number
  started_at: string
  completed_at?: string
  processing_duration?: number
  error_message?: string
}

export interface JobsResponse {
  jobs: ProcessingJob[]
  total: number
  page: number
  page_size: number
}

export const getJobsByDocument = async (documentId: string): Promise<JobsResponse> => {
  const response = await api.get(`/api/ai/jobs?document_id=${documentId}`)
  return response.data
}

export const getLatestJobsByDocument = async (documentId: string): Promise<ProcessingJob[]> => {
  const response = await getJobsByDocument(documentId)
  
  // Group by operation_type and get the latest completed job for each
  const latestJobs: { [key: string]: ProcessingJob } = {}
  
  response.jobs
    .filter(job => job.status === 'completed')
    .forEach(job => {
      const existing = latestJobs[job.operation_type]
      if (!existing || new Date(job.completed_at!) > new Date(existing.completed_at!)) {
        latestJobs[job.operation_type] = job
      }
    })
  
  return Object.values(latestJobs)
}

// Result retrieval functions
export const getExtractionResult = async (documentId: string) => {
  const response = await api.get(`/api/ai/results/extraction/${documentId}`)
  return response.data
}

export const getSummarizationResult = async (documentId: string) => {
  const response = await api.get(`/api/ai/results/summarization/${documentId}`)
  return response.data
}

export const getTaggingResult = async (documentId: string) => {
  const response = await api.get(`/api/ai/results/tagging/${documentId}`)
  return response.data
}

// External API Integration
export interface ExternalEndpoint {
  url: string
  headers?: Record<string, string>
  timeout?: number
}

export interface SendExtractionRequest {
  document_id: string
  extracted_fields: any[]
  endpoints: ExternalEndpoint[]
  metadata?: Record<string, any>
}

export interface SendSummaryRequest {
  document_id: string
  summary_text: string
  endpoints: ExternalEndpoint[]
  metadata?: Record<string, any>
}

export interface SendTagsRequest {
  document_id: string
  tags: any[]
  endpoints: ExternalEndpoint[]
  metadata?: Record<string, any>
}

export interface TransmissionResult {
  endpoint: string
  status: 'success' | 'failed'
  status_code?: number
  response?: string
  error?: string
}

export interface SendResponse {
  document_id: string
  transmission_id: string
  results: TransmissionResult[]
  total_endpoints: number
  successful: number
  failed: number
}

export const sendExtractionToExternal = async (request: SendExtractionRequest): Promise<SendResponse> => {
  const response = await api.post('/api/external/send/extraction', request)
  return response.data
}

export const sendSummaryToExternal = async (request: SendSummaryRequest): Promise<SendResponse> => {
  const response = await api.post('/api/external/send/summary', request)
  return response.data
}

export const sendTagsToExternal = async (request: SendTagsRequest): Promise<SendResponse> => {
  const response = await api.post('/api/external/send/tags', request)
  return response.data
}