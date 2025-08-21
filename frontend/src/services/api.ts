import axios from 'axios'

const API_BASE_URL = 'http://localhost:8000'

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // 60 seconds for AI processing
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